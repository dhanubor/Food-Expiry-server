require('dotenv').config()
const express = require('express')
const cors = require('cors')
const { connectDB } = require('./config/db')
const foodRoutes = require('./routes/foodRoutes')

const app = express()
const port = process.env.PORT || 3000

app.use(cors())
app.use(express.json())

app.get('/', (req, res) => {
  res.send('<h1>Career Cooking API</h1>')
})

// Routes
app.use('/foods', foodRoutes)

// Start Server
connectDB().then(() => {
  app.listen(port, () => {
    console.log(`🚀 Server running at http://localhost:${port}`)
  })
})
