
const express = require('express');
const router = express.Router();

const {
  authenticate,
  resolveOrganizationContext
} = require('../middleware/auth.middleware');

const {
  requireModule
} = require('../middleware/module.middleware');

const animalsController = require('../controllers/animals.controller');
const ownersController = require('../controllers/owners.controller');

// ==========================================
// SHELTER OPERATIONS ACCESS
// ==========================================

router.use(authenticate);
router.use(resolveOrganizationContext);
router.use(requireModule('shelter_operations'));

// ==========================================
// PEOPLE
// ==========================================

router.get('/people', ownersController.searchOwners);

router.get(
  '/people/:id',
  ownersController.getShelterOperationsPersonById
);

router.put(
  '/people/:id',
  ownersController.updateOwner
);

// ==========================================
// ANIMALS
// ==========================================

router.get('/animals', animalsController.getAnimalsByOwner);

router.delete(
  '/animals/:id',
  animalsController.deleteAnimal
);

module.exports = router;