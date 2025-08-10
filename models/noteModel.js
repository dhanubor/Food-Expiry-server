const { client } = require('../config/db')

const notesCollection = client.db('FoodTraker').collection('notes')

module.exports = notesCollection
