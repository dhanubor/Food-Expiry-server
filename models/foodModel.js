const { client } = require('../config/db')

const foodsCollection = client.db('FoodTraker').collection('foods')

module.exports = foodsCollection
