import {
  Badge,
  Button,
  Card,
  Col,
  Form,
  Row,
} from 'react-bootstrap';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowDown,
  faArrowUp,
  faChevronDown,
  faChevronRight,
  faGripVertical,
  faPaw,
  faPlus,
  faTrash,
  faUser,
} from '@fortawesome/free-solid-svg-icons';

import ConditionEditor from './ConditionEditor';

import {
  isChoiceType,
  isSpecialBlock,
  questionTypes,
} from './formBuilder.constants';

import type {
  Condition,
  PeopleInformationRole,
  Question,
  QuestionGroup,
  QuestionType,
  SubmissionField,
  SubmissionMapping,
} from './formBuilder.types';

export interface QuestionMappingOption {
  value: SubmissionField;
  label: string;
  description: string;
  sourceField?: string;
  disabled?: boolean;
}

interface QuestionEditorProps {
  formType: string;
  question: Question;
  sectionId: string;
  sectionIndex: number;
  questionIndex: number;
  questionCount: number;
  collapsed: boolean;
  dragged: boolean;

  availableGroups: QuestionGroup[];
  previousQuestions: Question[];

  mappingOptions: QuestionMappingOption[];
  submissionMappings: Partial<
    Record<SubmissionField, SubmissionMapping>
  >;
  onSetSubmissionMapping: (
    field: SubmissionField,
    sourceField: string | undefined,
    checked: boolean
  ) => void;
  onUpdateAnswerDisplay: (
    field: SubmissionField,
    originalAnswer: string,
    displayValue: string
  ) => void;

  onToggle: () => void;
  onUpdate: (changes: Partial<Question>) => void;
  onChangeType: (type: QuestionType) => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;

  onDragStart: (
    event: React.DragEvent<HTMLButtonElement>
  ) => void;
  onDragEnd: () => void;
  onDragOver: (event: React.DragEvent<HTMLElement>) => void;
  onDrop: (event: React.DragEvent<HTMLElement>) => void;
}

export default function QuestionEditor({
  formType,
  question,
  sectionIndex,
  questionIndex,
  questionCount,
  collapsed,
  dragged,
  availableGroups,
  previousQuestions,
  mappingOptions,
  submissionMappings,
  onSetSubmissionMapping,
  onUpdateAnswerDisplay,
  onToggle,
  onUpdate,
  onChangeType,
  onMove,
  onDelete,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
}: QuestionEditorProps) {
  const isSpecial = isSpecialBlock(question.type);
  const isAnimalControlReport = formType === 'animal_control_report';

  const getMapping = (field: SubmissionField) =>
    submissionMappings[field];

  const isMappedToThisQuestion = (
    field: SubmissionField,
    sourceField?: string
  ) => {
    const mapping = getMapping(field);

    return (
      mapping?.questionId === question.id &&
      (mapping.field ?? '') === (sourceField ?? '')
    );
  };

  const activeMappings = mappingOptions.filter((option) =>
    isMappedToThisQuestion(option.value, option.sourceField)
  );

  return (
    <Card
      className={`mb-3 border ${dragged ? 'opacity-50' : ''}`}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <Card.Header className="bg-white">
        <div className="d-flex justify-content-between align-items-center gap-3">
          <Button
            variant="link"
            className="text-start text-decoration-none text-dark p-0 flex-grow-1"
            onClick={onToggle}
            aria-expanded={!collapsed}
          >
            <FontAwesomeIcon
              icon={collapsed ? faChevronRight : faChevronDown}
              className="me-2"
            />

            <strong>
              {sectionIndex + 1}.{questionIndex + 1}{' '}
              {isSpecial
              ? question.type === 'owner_information'
                ? 'People Information'
                : question.type === 'owner_information_ac'
                  ? 'Owner Information - AC'
                  : question.type === 'animal_information_ac'
                    ? 'Animal Information - AC'
                    : 'Animal Information'
              : question.label || 'Untitled Question'}
            </strong>

            {!isSpecial && question.required && (
              <Badge bg="danger" className="ms-2">
                Required
              </Badge>
            )}

            {!isSpecial && question.staffOnly && (
              <Badge bg="warning" text="dark" className="ms-2">
                Staff Only
              </Badge>
            )}

            {question.condition && (
              <Badge bg="info" className="ms-2">
                Conditional
              </Badge>
            )}

            {activeMappings.length > 0 && (
              <Badge bg="success" className="ms-2">
                Submission Data
              </Badge>
            )}
          </Button>

          <div className="d-flex align-items-center gap-1 flex-shrink-0">
            <Button
              variant="outline-secondary"
              size="sm"
              draggable
              title="Drag to reorder element"
              aria-label="Drag to reorder element"
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
              style={{ cursor: 'grab' }}
            >
              <FontAwesomeIcon icon={faGripVertical} />
            </Button>

            <Button
              variant="outline-secondary"
              size="sm"
              title="Move element up"
              aria-label="Move element up"
              disabled={questionIndex === 0}
              onClick={() => onMove(-1)}
            >
              <FontAwesomeIcon icon={faArrowUp} />
            </Button>

            <Button
              variant="outline-secondary"
              size="sm"
              title="Move element down"
              aria-label="Move element down"
              disabled={questionIndex === questionCount - 1}
              onClick={() => onMove(1)}
            >
              <FontAwesomeIcon icon={faArrowDown} />
            </Button>

            <Button
              variant="outline-danger"
              size="sm"
              title="Delete element"
              aria-label="Delete element"
              onClick={onDelete}
            >
              <FontAwesomeIcon icon={faTrash} />
            </Button>
          </div>
        </div>
      </Card.Header>

      {!collapsed && (
        <Card.Body>
          <Form.Group className="mb-3">
            <Form.Label>
              <strong>
                {isSpecial ? 'Form Element' : 'Answer Type'}
              </strong>
            </Form.Label>

            <Form.Select
              value={question.type}
              onChange={(event) =>
                onChangeType(event.target.value as QuestionType)
              }
            >
              {questionTypes.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </Form.Select>
          </Form.Group>

          {question.type === 'owner_information' && (
            <div className="border rounded p-3 bg-light mb-3">
              <h6 className="mb-2">
                <FontAwesomeIcon icon={faUser} className="me-2" />
                People Information
              </h6>

              <p className="text-muted small mb-3">
                This element collects information about a person
                involved in the submission. The person's information
                is stored in the existing people (owners) table.
              </p>

              {isAnimalControlReport && (
                <Form.Group className="mb-3">
                  <Form.Label>
                    <strong>Person's Role</strong>
                  </Form.Label>

                  <Form.Select
                    value={question.peopleRole ?? 'owner'}
                    onChange={(event) =>
                      onUpdate({
                        peopleRole: event.target.value as PeopleInformationRole,
                      })
                    }
                  >
                    <option value="owner">Animal Owner</option>
                    <option value="suspected_owner">Suspected Owner</option>
                    <option value="victim">Victim</option>
                    <option value="other">Other Involved Person</option>
                  </Form.Select>

                  <Form.Text className="text-muted">
                    Identifies this person's role in the Animal Control
                    Report.
                  </Form.Text>
                </Form.Group>
              )}

              <ul className="small mb-0">
                <li>First and last name</li>
                <li>Email and phone number</li>
                <li>Address and secondary address</li>
                <li>City, county, state, and ZIP code</li>
              </ul>
            </div>
          )}

          {question.type === 'owner_information_ac' && (
            <div className="border rounded p-3 bg-light mb-3">
              <h6 className="mb-2">
                <FontAwesomeIcon icon={faUser} className="me-2" />
                Owner Information - AC
              </h6>

              <p className="text-muted small mb-3">
                This element displays the Animal Control person information
                form. All fields are optional, allowing officers to record
                whatever information is available at the time of the report.
              </p>

              <ul className="small mb-0">
                <li>First and last name</li>
                <li>Date of birth</li>
                <li>Gender and race</li>
                <li>Email and phone number</li>
                <li>Address and secondary address</li>
                <li>City, county, state, and ZIP code</li>
              </ul>
            </div>
          )}

          {question.type === 'animal_information' && (
            <div className="border rounded p-3 bg-light mb-3">
              <h6 className="mb-2">
                <FontAwesomeIcon icon={faPaw} className="me-2" />
                Animal Information
              </h6>

              <p className="text-muted small mb-2">
                This element displays the standard Animal Form to the
                applicant.
              </p>

              <ul className="small mb-0">
                <li>Animal name and species</li>
                <li>Sex and altered status</li>
                <li>Breed, color, and pattern</li>
                <li>Age, approximate birthdate, and weight</li>
                <li>Microchip information</li>
              </ul>

              <hr />

              <Form.Group className="mb-3">
                <Form.Label>
                  <strong>
                    How should the number of animals be determined?
                  </strong>
                </Form.Label>

                <Form.Select
                  value={question.animalCountSource ?? 'fixed'}
                  onChange={(event) =>
                    onUpdate({
                      animalCountSource: event.target.value as
                        | 'fixed'
                        | 'question',
                      animalCountQuestionId: undefined,
                    })
                  }
                >
                  <option value="fixed">
                    Fixed number of animals
                  </option>
                  <option value="question">
                    Based on an earlier number question
                  </option>
                </Form.Select>
              </Form.Group>

              {question.animalCountSource === 'question' && (
                <Form.Group>
                  <Form.Label>
                    <strong>
                      Which question determines the number of animals?
                    </strong>
                  </Form.Label>

                  <Form.Select
                    value={question.animalCountQuestionId ?? ''}
                    onChange={(event) =>
                      onUpdate({
                        animalCountQuestionId: event.target.value,
                      })
                    }
                  >
                    <option value="">Choose a number question</option>

                    {previousQuestions
                      .filter((item) => item.type === 'number')
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                  </Form.Select>

                  {previousQuestions.filter(
                    (item) => item.type === 'number'
                  ).length === 0 && (
                    <Form.Text className="text-muted">
                      Add a Number question before this Animal
                      Information block to use it as the animal count.
                    </Form.Text>
                  )}
                </Form.Group>
              )}
            </div>
          )}

          {question.type === 'animal_information_ac' && (
          <div className="border rounded p-3 bg-light mb-3">
            <h6 className="mb-2">
              <FontAwesomeIcon icon={faPaw} className="me-2" />
              Animal Information - AC
            </h6>

            <p className="text-muted small mb-3">
              This element displays the Animal Control animal information
              form. All fields are optional.
            </p>

            <ul className="small mb-0">
              <li>Animal name and species</li>
              <li>Sex and altered status</li>
              <li>Primary and secondary breed</li>
              <li>Age and approximate birthdate</li>
              <li>Approximate weight</li>
              <li>Primary and secondary color and pattern</li>
              <li>Microchip number and issuer</li>
              <li>Rabies tag number</li>
              <li>Rabies expiration date</li>
              <li>Veterinarian</li>
            </ul>
          </div>
        )}

          {!isSpecial && (
            <>
              <Form.Group className="mb-3">
                <Form.Label>
                  <strong>
                    {question.type === 'content'
                      ? 'Information / Content'
                      : 'Question'}
                  </strong>
                </Form.Label>

                <Form.Control
                  as="textarea"
                  rows={2}
                  value={question.label}
                  onChange={(event) =>
                    onUpdate({ label: event.target.value })
                  }
                  placeholder="Enter question wording..."
                />
              </Form.Group>

              {question.type === 'number' && (
                <Form.Text className="text-muted d-block mb-3">
                  Applicants will enter a numeric value. Minimum and
                  maximum limits can be added when we build the public
                  form.
                </Form.Text>
              )}

              {isChoiceType(question.type) && (
                <Form.Group className="mb-3">
                  <Form.Label>
                    <strong>Answer Choices</strong>
                  </Form.Label>

                  {question.options.map((option, optionIndex) => (
                    <div
                      key={optionIndex}
                      className="d-flex gap-2 mb-2 align-items-center"
                    >
                      <Form.Control
                        value={option}
                        onChange={(event) => {
                          const updatedOptions = [...question.options];
                          updatedOptions[optionIndex] = event.target.value;
                          onUpdate({ options: updatedOptions });
                        }}
                        placeholder={`Choice ${optionIndex + 1}`}
                      />

                      <Button
                        variant="outline-danger"
                        size="sm"
                        onClick={() =>
                          onUpdate({
                            options: question.options.filter(
                              (_, index) => index !== optionIndex
                            ),
                          })
                        }
                        title="Remove choice"
                        disabled={question.options.length <= 1}
                      >
                        <FontAwesomeIcon icon={faTrash} />
                      </Button>
                    </div>
                  ))}

                  <Button
                    variant="outline-primary"
                    size="sm"
                    onClick={() =>
                      onUpdate({
                        options: [...question.options, ''],
                      })
                    }
                  >
                    <FontAwesomeIcon icon={faPlus} className="me-1" />
                    Add Answer Choice
                  </Button>
                </Form.Group>
              )}

              {question.type === 'file_upload' && (
                <div className="border rounded p-3 bg-light mb-3">
                  <h6 className="mb-2">File Upload Settings</h6>

                  <p className="text-muted small">
                    Applicants will be able to attach files to this
                    question. File storage and upload processing will
                    be connected when the backend is implemented.
                  </p>

                  <Form.Group className="mb-3">
                    <Form.Label>
                      <strong>Accepted File Types</strong>
                    </Form.Label>

                    <Form.Control
                      value={
                        question.fileAccept ??
                        '.pdf,.jpg,.jpeg,.png,.doc,.docx'
                      }
                      onChange={(event) =>
                        onUpdate({ fileAccept: event.target.value })
                      }
                      placeholder=".pdf,.jpg,.png,.doc,.docx"
                    />

                    <Form.Text className="text-muted">
                      Enter extensions separated by commas. For
                      example: .pdf,.jpg,.png
                    </Form.Text>
                  </Form.Group>

                  <Form.Check
                    type="switch"
                    id={`multiple-files-${question.id}`}
                    label="Allow multiple files"
                    checked={question.allowMultipleFiles ?? true}
                    onChange={(event) =>
                      onUpdate({
                        allowMultipleFiles: event.target.checked,
                      })
                    }
                  />
                </div>
              )}

              {question.type === 'signature' && (
                <div className="border rounded p-3 bg-light mb-3">
                  <h6 className="mb-2">Signature Settings</h6>

                  <p className="text-muted small mb-2">
                    Applicants can provide their signature using any
                    of the following methods:
                  </p>

                  <ul className="small mb-0">
                    <li>Type their name using a signature-style font</li>
                    <li>Draw their signature using a mouse, stylus, or touchscreen</li>
                    <li>Upload an image of their signature</li>
                  </ul>
                </div>
              )}

              {question.type !== 'content' && (
                <Row className="g-3">
                  <Col xs={12} md={6}>
                    <Form.Check
                      type="switch"
                      id={`required-${question.id}`}
                      label="Required Question"
                      checked={question.required}
                      onChange={(event) =>
                        onUpdate({ required: event.target.checked })
                      }
                    />
                  </Col>
                </Row>
              )}
            </>
          )}

          {mappingOptions.length > 0 && !question.staffOnly && (
            <div className="border rounded p-3 mt-4 mb-3">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <h6 className="mb-0">Submission Data</h6>
                {activeMappings.length > 0 && (
                  <Badge bg="success">
                    {activeMappings.length} mapped
                  </Badge>
                )}
              </div>

              <p className="text-muted small mb-3">
                Select which information this question provides for
                your submissions list.
              </p>

              {mappingOptions.map((option) => {
                const mapping = getMapping(option.value);
                const checked = isMappedToThisQuestion(
                  option.value,
                  option.sourceField
                );

                const isChoiceQuestion =
                  !isSpecial &&
                  (isChoiceType(question.type) ||
                    question.type === 'yes_no');

                return (
                  <div
                    key={`${option.value}-${option.sourceField ?? 'answer'}`}
                    className="mb-3"
                  >
                    <Form.Check
                      type="checkbox"
                      id={`submission-${question.id}-${option.value}`}
                      label={
                        <span>
                          <strong>{option.label}</strong>
                          <span className="d-block text-muted small">
                            {option.description}
                          </span>
                        </span>
                      }
                      checked={checked}
                      disabled={option.disabled}
                      onChange={(event) =>
                        onSetSubmissionMapping(
                          option.value,
                          option.sourceField,
                          event.target.checked
                        )
                      }
                    />

                    {checked &&
                      isChoiceQuestion &&
                      question.options.length > 0 && (
                        <div className="ms-4 mt-2 p-2 bg-light rounded">
                          <div className="small fw-semibold mb-1">
                            Display labels
                          </div>

                          <p className="text-muted small mb-2">
                            These labels change how answers appear in
                            the submissions list. The applicant's
                            original answer is not changed.
                          </p>

                          {question.options.map((optionText) => (
                            <Form.Group
                              key={optionText}
                              className="mb-2"
                            >
                              <Form.Label className="small text-muted mb-1">
                                {optionText}
                              </Form.Label>

                              <Form.Control
                                size="sm"
                                value={
                                  mapping?.answerMappings?.[optionText] ??
                                  optionText
                                }
                                onChange={(event) =>
                                  onUpdateAnswerDisplay(
                                    option.value,
                                    optionText,
                                    event.target.value
                                  )
                                }
                              />
                            </Form.Group>
                          ))}
                        </div>
                      )}
                  </div>
                );
              })}

              {activeMappings.length === 0 && (
                <div className="text-muted small">
                  This question is not currently used as submission data.
                </div>
              )}
            </div>
          )}

          <ConditionEditor
            condition={question.condition}
            availableGroups={availableGroups}
            onChange={(condition: Condition | undefined) =>
              onUpdate({ condition })
            }
          />
        </Card.Body>
      )}
    </Card>
  );
}