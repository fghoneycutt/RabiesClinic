const pool = require('../../db');

const {
  isPlainObject,
  sendServerError,
  getUploadedFilesByQuestion
} = require('../../utils/forms/forms.helpers');

const {
  uploadSubmissionFiles,
  removeStorageFiles
} = require('../../services/forms/formFiles.service');

const ALLOWED_PARTICIPANT_ROLES = [
  'owner',
  'suspected_owner',
  'victim',
  'other'
];

const PERSON_FIELDS = [
  'first_name',
  'last_name',
  'email',
  'phone',
  'address',
  'secondary_address',
  'city',
  'county',
  'state',
  'zip_code'
];

const cleanPerson = (person) => {
  const cleaned = {};

  PERSON_FIELDS.forEach((field) => {
    const value = person[field];

    cleaned[field] =
      typeof value === 'string' && value.trim()
        ? value.trim()
        : null;
  });

  return cleaned;
};

const createPersonSnapshot = (person) => ({
  id: person.id,
  first_name: person.first_name,
  last_name: person.last_name,
  email: person.email,
  phone: person.phone,
  address: person.address,
  secondary_address: person.secondary_address,
  city: person.city,
  county: person.county,
  state: person.state,
  zip_code: person.zip_code
});

// ==========================================
// SUBMIT ANIMAL CONTROL REPORT
// POST /api/forms/:id/animal-control-report/submit
// ==========================================

exports.submitAnimalControlReport = async (req, res) => {
  const uploadedStoragePaths = [];

  let submissionId = null;
  let organizationId = null;

  const client = await pool.connect();

  try {
    const formAccess = req.formAccess;

    if (!formAccess) {
      return res.status(404).json({
        message: 'Form not found.'
      });
    }

    // --------------------------------------
    // VERIFY FORM TYPE AND ORGANIZATION
    // --------------------------------------

    const formResult = await client.query(
      `SELECT
         id,
         organization_id,
         form_type,
         definition
       FROM forms
       WHERE id::text = $1
         AND organization_id::text = $2
       LIMIT 1`,
      [
        String(formAccess.id),
        String(formAccess.organization_id)
      ]
    );

    if (formResult.rows.length === 0) {
      return res.status(404).json({
        message: 'Form not found.'
      });
    }

    const form = formResult.rows[0];

    if (form.form_type !== 'animal_control_report') {
      return res.status(400).json({
        message: 'The selected form is not an Animal Control Report form.'
      });
    }

    if (
      !isPlainObject(form.definition) ||
      !Array.isArray(form.definition.sections)
    ) {
      return res.status(409).json({
        message: 'This report form has not been configured yet.'
      });
    }

    organizationId = form.organization_id;

    // --------------------------------------
    // PARSE REQUEST DATA
    // --------------------------------------

    let responses = req.body?.responses;
    let participants = req.body?.participants;
    let animals = req.body?.animals;

    if (typeof responses === 'string') {
      try {
        responses = JSON.parse(responses);
      } catch {
        return res.status(400).json({
          message: 'Report responses contain invalid JSON.'
        });
      }
    }

    if (typeof participants === 'string') {
      try {
        participants = JSON.parse(participants);
      } catch {
        return res.status(400).json({
          message: 'Report participants contain invalid JSON.'
        });
      }
    }

    if (typeof animals === 'string') {
      try {
        animals = JSON.parse(animals);
      } catch {
        return res.status(400).json({
          message: 'Report animals contain invalid JSON.'
        });
      }
    }

    if (!isPlainObject(responses)) {
      return res.status(400).json({
        message: 'Report responses must be provided as an object.'
      });
    }

    participants = participants === undefined ? [] : participants;
    animals = animals === undefined ? [] : animals;

    if (!Array.isArray(participants)) {
      return res.status(400).json({
        message: 'Report participants must be an array.'
      });
    }

    if (!Array.isArray(animals)) {
      return res.status(400).json({
        message: 'Report animals must be an array.'
      });
    }

    if (participants.length > 100 || animals.length > 100) {
      return res.status(400).json({
        message: 'A report cannot contain more than 100 participants or animals.'
      });
    }

    // --------------------------------------
    // PROCESS UPLOADED FILES
    // --------------------------------------

    const files = Array.isArray(req.files)
      ? req.files
      : [];

    if (
      files.some(
        file => !file.fieldname.startsWith('file_')
      )
    ) {
      return res.status(400).json({
        message: 'An uploaded file has an invalid question reference.'
      });
    }

    const uploadedFilesByQuestion =
      getUploadedFilesByQuestion(files);

    // --------------------------------------
    // BEGIN DATABASE TRANSACTION
    // --------------------------------------

    await client.query('BEGIN');

    // --------------------------------------
    // CREATE FORM SUBMISSION
    // --------------------------------------

    const submissionResult = await client.query(
      `INSERT INTO form_submissions (
         organization_id,
         form_id,
         form_snapshot,
         species,
         surrender_type,
         responses,
         status
       )
       VALUES (
         $1,
         $2,
         $3::jsonb,
         NULL,
         NULL,
         $4::jsonb,
         'submitted'
       )
       RETURNING
         id,
         organization_id,
         form_id,
         status,
         submitted_at`,
      [
        organizationId,
        form.id,
        JSON.stringify(form.definition),
        JSON.stringify(responses)
      ]
    );

    const submission = submissionResult.rows[0];
    submissionId = submission.id;

    // --------------------------------------
    // PROCESS PARTICIPANTS
    // --------------------------------------

    const savedParticipants = [];

    for (const participant of participants) {
      if (!isPlainObject(participant)) {
        throw new Error('Invalid participant entry.');
      }

      const role = participant.role;

      if (!ALLOWED_PARTICIPANT_ROLES.includes(role)) {
        throw new Error('A participant has an invalid role.');
      }

      let person;

      // ------------------------------------
      // EXISTING PERSON
      // ------------------------------------

      if (participant.owner_id) {
        const personResult = await client.query(
          `SELECT
             id,
             first_name,
             last_name,
             email,
             phone,
             address,
             secondary_address,
             city,
             county,
             state,
             zip_code
           FROM owners
           WHERE id::text = $1
             AND organization_id::text = $2
           LIMIT 1`,
          [
            String(participant.owner_id),
            String(organizationId)
          ]
        );

        if (personResult.rows.length === 0) {
          throw new Error(
            'One of the selected people could not be found in this organization.'
          );
        }

        person = personResult.rows[0];

      } else {
        // ----------------------------------
        // CREATE NEW PERSON
        // ----------------------------------

        if (!isPlainObject(participant.person)) {
          throw new Error(
            'A new participant must include person information.'
          );
        }

        const personData = cleanPerson(
          participant.person
        );

        if (
          !personData.first_name ||
          !personData.last_name
        ) {
          throw new Error(
            'New participants must have a first and last name.'
          );
        }

        const personResult = await client.query(
          `INSERT INTO owners (
             first_name,
             last_name,
             email,
             phone,
             address,
             secondary_address,
             city,
             county,
             state,
             zip_code,
             organization_id
           )
           VALUES (
             $1, $2, $3, $4, $5, $6,
             $7, $8, $9, $10, $11
           )
           RETURNING
             id,
             first_name,
             last_name,
             email,
             phone,
             address,
             secondary_address,
             city,
             county,
             state,
             zip_code`,
          [
            personData.first_name,
            personData.last_name,
            personData.email,
            personData.phone,
            personData.address,
            personData.secondary_address,
            personData.city,
            personData.county,
            personData.state,
            personData.zip_code,
            organizationId
          ]
        );

        person = personResult.rows[0];
      }

      const personSnapshot = createPersonSnapshot(person);

      await client.query(
        `INSERT INTO animal_control_report_participants (
           organization_id,
           submission_id,
           person_id,
           role,
           person_snapshot
         )
         VALUES ($1, $2, $3, $4, $5::jsonb)`,
        [
          organizationId,
          submissionId,
          String(person.id),
          role,
          JSON.stringify(personSnapshot)
        ]
      );

      savedParticipants.push({
        person_id: person.id,
        role,
        person: personSnapshot
      });
    }

    // --------------------------------------
    // PROCESS ANIMALS
    // --------------------------------------

    const savedAnimals = [];

    for (const animal of animals) {
      if (!isPlainObject(animal)) {
        throw new Error('Invalid animal entry.');
      }

      let animalId = null;
      let animalSnapshot = {};

      if (animal.animal_id) {
        const animalResult = await client.query(
          `SELECT *
           FROM animals
           WHERE id::text = $1
             AND organization_id::text = $2
           LIMIT 1`,
          [
            String(animal.animal_id),
            String(organizationId)
          ]
        );

        if (animalResult.rows.length === 0) {
          throw new Error(
            'One of the selected animals could not be found in this organization.'
          );
        }

        const existingAnimal = animalResult.rows[0];

        animalId = existingAnimal.id;
        animalSnapshot = existingAnimal;

      } else {
        if (
          !isPlainObject(animal.animal_snapshot)
        ) {
          throw new Error(
            'An unidentified animal must include an animal snapshot.'
          );
        }

        animalSnapshot = animal.animal_snapshot;
      }

      await client.query(
        `INSERT INTO animal_control_report_animals (
           organization_id,
           submission_id,
           animal_id,
           animal_snapshot
         )
         VALUES ($1, $2, $3, $4::jsonb)`,
        [
          organizationId,
          submissionId,
          animalId === null ? null : String(animalId),
          JSON.stringify(animalSnapshot)
        ]
      );

      savedAnimals.push({
        animal_id: animalId,
        animal: animalSnapshot
      });
    }

    // --------------------------------------
    // COMMIT
    // --------------------------------------

    await client.query('COMMIT');

    // --------------------------------------
    // UPLOAD DOCUMENTS
    // --------------------------------------

    await uploadSubmissionFiles({
      organizationId,
      submissionId,
      uploadedFilesByQuestion,
      uploadedStoragePaths
    });

    return res.status(201).json({
      message: 'Animal Control Report submitted successfully.',
      submission,
      participants: savedParticipants,
      animals: savedAnimals
    });

  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error(
        'Animal Control Report rollback failed:',
        rollbackError
      );
    }

    // --------------------------------------
    // CLEAN UP STORAGE FILES
    // --------------------------------------

    if (uploadedStoragePaths.length > 0) {
      try {
        const { error: cleanupError } =
          await removeStorageFiles(uploadedStoragePaths);

        if (cleanupError) {
          console.error(
            'Could not clean up report documents:',
            cleanupError
          );
        }
      } catch (cleanupError) {
        console.error(
          'Could not clean up report documents:',
          cleanupError
        );
      }
    }

    // --------------------------------------
    // CLEAN UP SUBMISSION IF COMMITTED
    // --------------------------------------

    if (submissionId !== null) {
      try {
        await pool.query(
          `DELETE FROM animal_control_report_participants
           WHERE submission_id = $1`,
          [String(submissionId)]
        );

        await pool.query(
          `DELETE FROM animal_control_report_animals
           WHERE submission_id = $1`,
          [String(submissionId)]
        );

        await pool.query(
          `DELETE FROM form_submissions
           WHERE id::text = $1`,
          [String(submissionId)]
        );
      } catch (cleanupError) {
        console.error(
          'Could not clean up incomplete report submission:',
          cleanupError
        );
      }
    }

    console.error(
      'Error submitting Animal Control Report:',
      error
    );

    // Return expected validation/lookup errors to the client.
    if (
      error.message === 'Invalid participant entry.' ||
      error.message === 'A participant has an invalid role.' ||
      error.message === 'A new participant must include person information.' ||
      error.message === 'New participants must have a first and last name.' ||
      error.message === 'One of the selected people could not be found in this organization.' ||
      error.message === 'Invalid animal entry.' ||
      error.message === 'An unidentified animal must include an animal snapshot.' ||
      error.message === 'One of the selected animals could not be found in this organization.'
    ) {
      return res.status(400).json({
        message: error.message
      });
    }

    return sendServerError(
      res,
      error,
      'Error submitting Animal Control Report:'
    );

  } finally {
    client.release();
  }
};