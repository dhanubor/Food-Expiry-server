const express = require('express')
const router = express.Router()
const foodController = require('../controllers/foodController')
const verifyFirebaseToken = require('../middleware/verifyFirebaseToken')

router.get('/', foodController.getAllFoods)
router.get('/by-email', verifyFirebaseToken, foodController.getFoodsByEmail)
router.get('/expired-foods', foodController.getFoodExpiring)
router.get('/soon-expiring', foodController.getSoonExpiring)
router.get('/:id', foodController.getFoodById)

router.post('/', foodController.createFood)
router.put('/:id', foodController.updateFood)
router.delete('/:id', foodController.deleteFood)

module.exports = router
