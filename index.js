const express = require('express')
const cors = require('cors')
const app = express()
// ✅ FIXED Firebase Token Middleware

const admin = require('firebase-admin')
const serviceAccount = require('./firebase-service-key.json')
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb')
const port = process.env.PORT || 3000
require('dotenv').config()
//middlewere
app.use(cors())
app.use(express.json())

//mongodb

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASSWORD}@cluster0.opucbkg.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
})

//firebase

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
})

// Firebase Token Verification Middleware
const verifyFirebaseToken = async (req, res, next) => {
  const authHeader = req.headers?.authorization

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).send({ message: 'unauthorized access' })
  }
  const token = authHeader.split(' ')[1]

  try {
    const decoded = await admin.auth().verifyIdToken(token)
    console.log('decoded token', decoded)
    req.decoded = decoded
    next()
  } catch (error) {
    return res.status(401).send({ message: 'unauthorized access' })
  }
}

// const veryfyTokenEmail = (req, res, next) =>{
//   if(req.query.email !== req.decoded.email
//   ){
//     res.status(403).send({message: 'forbidden access'})
//   }
//   next();
// }

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    await client.connect()

    const foodsCollection = client.db('FoodTraker').collection('foods')
    const notesCollection = client.db('FoodTraker').collection('notes')
    //food get
    // ✅ পাবলিকভাবে সব ফুড পাওয়া যাবে (কোনো টোকেন লাগবে না)
    app.get('/foods', async (req, res) => {
      try {
        const result = await foodsCollection.find().toArray()
        res.send(result)
      } catch (error) {
        console.error('Error fetching foods:', error.message)
        res.status(500).send({ error: 'Internal Server Error' })
      }
    })

    // ✅ প্রাইভেটভাবে নির্দিষ্ট ইউজারের ফুড (টোকেন ও ইমেইল ভেরিফাই)
    app.get('/foods-by-email', verifyFirebaseToken, async (req, res) => {
      const emailFromQuery = req.query.email
      const emailFromToken = req.decoded.email

      if (!emailFromQuery || emailFromQuery !== emailFromToken) {
        return res.status(403).send({ message: 'forbidden access' })
      }

      try {
        const result = await foodsCollection
          .find({ userEmail: emailFromQuery })
          .toArray()
        res.send(result)
      } catch (error) {
        console.error('Error fetching foods by email:', error.message)
        res.status(500).send({ error: 'Internal Server Error' })
      }
    })

    // delete a food by ID
    app.delete('/foods/:id', async (req, res) => {
      const id = req.params.id
      const query = { _id: new ObjectId(id) }
      const result = await foodsCollection.deleteOne(query)
      res.send(result)
    })

    //foood id
    app.get('/foods/:id', async (req, res) => {
      const id = req.params.id
      const query = { _id: new ObjectId(id) }
      const result = await foodsCollection.findOne(query)
      res.send(result)
    })
    //food post
    app.post('/foods', async (req, res) => {
      const newfood = req.body
      console.log(newfood)
      const result = await foodsCollection.insertOne(newfood)
      res.send(result)
    })
    //note get
    app.get('/notes', verifyFirebaseToken, async (req, res) => {
      const email = req.query.email

      if (email !== req.decoded.email) {
        return res.status(403).send({ message: 'forbidden access' })
      }
      const query = {
        applicant: email,
      }
      const result = await notesCollection.find(query).toArray()

      for (const application of result) {
        const noteId = application.id
        if (ObjectId.isValid(noteId)) {
          const foodQuery = { _id: new ObjectId(noteId) }
          const food = await foodsCollection.findOne(foodQuery)
          if (food) {
            application.foodTitle = food.foodTitle
            application.foodImage = food.foodImage
          }
        }
      }
      res.send(result)
    })

    //notes post
    app.post('/notes', async (req, res) => {
      const notePost = req.body
      console.log(notePost)
      const result = await notesCollection.insertOne(notePost)
      res.send(result)
    })

    // ✅ POST route - Food item e note add korar jonno
    app.post('/foods/:id/notes', verifyFirebaseToken, async (req, res) => {
      try {
        const foodId = req.params.id
        const { note, addedDate, addedBy } = req.body
        const userEmail = req.decoded.email

        // Validation check
        if (!note || !note.trim()) {
          return res.status(400).json({ error: 'Note text is required' })
        }

        // Check if the food item exists
        const food = await foodsCollection.findOne({
          _id: new ObjectId(foodId),
        })

        if (!food) {
          return res.status(404).json({ error: 'Food item not found' })
        }

        // Authorization check - শুধুমাত্র যে user এই food add করেছে সে note add করতে পারবে
        if (food.userEmail !== userEmail) {
          return res.status(403).json({
            error: 'You can only add notes to your own food items',
          })
        }

        // Create new note object
        const newNote = {
          text: note.trim(),
          addedDate: addedDate || new Date().toISOString(),
          addedBy: addedBy || userEmail,
          _id: new ObjectId(), // Individual note ID
        }

        // Update the food document - notes array te note add koro
        const result = await foodsCollection.updateOne(
          { _id: new ObjectId(foodId) },
          {
            $push: {
              notes: newNote,
            },
          }
        )

        if (result.modifiedCount === 0) {
          return res.status(500).json({ error: 'Failed to add note' })
        }

        // Updated food document return koro
        const updatedFood = await foodsCollection.findOne({
          _id: new ObjectId(foodId),
        })

        res.status(200).json({
          message: 'Note added successfully',
          notes: updatedFood.notes || [],
          food: updatedFood,
        })
      } catch (error) {
        console.error('Error adding note:', error)
        res.status(500).json({
          error: 'Internal server error',
          details: error.message,
        })
      }
    })

    // ✅ GET route - Specific food er notes dekhanor jonno
    app.get('/foods/:id/notes', verifyFirebaseToken, async (req, res) => {
      try {
        const foodId = req.params.id
        const userEmail = req.decoded.email

        const food = await foodsCollection.findOne(
          { _id: new ObjectId(foodId) },
          { projection: { notes: 1, foodTitle: 1, userEmail: 1 } }
        )

        if (!food) {
          return res.status(404).json({ error: 'Food item not found' })
        }

        res.status(200).json({
          notes: food.notes || [],
          foodTitle: food.foodTitle,
          canAddNote: food.userEmail === userEmail,
          userEmail: food.userEmail,
        })
      } catch (error) {
        console.error('Error fetching notes:', error)
        res.status(500).json({
          error: 'Internal server error',
          details: error.message,
        })
      }
    })
    // Update food
    app.put('/foods/:id', async (req, res) => {
      try {
        const { id } = req.params
        const {
          foodTitle,
          foodImage,
          category,
          quantity,
          expiryDate,
          description,
        } = req.body

        if (!ObjectId.isValid(id)) {
          return res.status(400).json({ error: 'Invalid food ID' })
        }

        // Validation
        if (!foodTitle || !category || !quantity || !expiryDate) {
          return res.status(400).json({
            error: 'Required fields: foodTitle, category, quantity, expiryDate',
          })
        }

        const updateData = {
          foodTitle,
          foodImage: foodImage || '',
          category,
          quantity,
          expiryDate,
          description: description || '',
          updatedAt: new Date(),
        }

        const result = await foodsCollection.updateOne(
          { _id: new ObjectId(id) },
          { $set: updateData }
        )

        if (result.matchedCount === 0) {
          return res.status(404).json({ error: 'Food not found' })
        }

        // Return updated food with calculated status
        const updatedFood = await foodsCollection.findOne({
          _id: new ObjectId(id),
        })
        const foodWithStatus = {
          ...updatedFood,
          calculatedStatus: calculateStatus(updatedFood.expiryDate),
        }

        res.json(foodWithStatus)
      } catch (error) {
        console.error('Error updating food:', error)
        res.status(500).json({ error: 'Internal server error' })
      }
    })
    // ✅ DELETE route - Specific note delete korar jonno (optional)
    app.delete(
      '/foods/:foodId/notes/:noteId',
      verifyFirebaseToken,
      async (req, res) => {
        try {
          const { foodId, noteId } = req.params
          const userEmail = req.decoded.email

          // Check if user owns the food item
          const food = await foodsCollection.findOne({
            _id: new ObjectId(foodId),
          })

          if (!food) {
            return res.status(404).json({ error: 'Food item not found' })
          }

          if (food.userEmail !== userEmail) {
            return res.status(403).json({
              error: 'You can only delete notes from your own food items',
            })
          }

          // Remove the specific note
          const result = await foodsCollection.updateOne(
            { _id: new ObjectId(foodId) },
            {
              $pull: {
                notes: { _id: new ObjectId(noteId) },
              },
            }
          )

          if (result.modifiedCount === 0) {
            return res
              .status(404)
              .json({ error: 'Note not found or already deleted' })
          }

          res.status(200).json({
            message: 'Note deleted successfully',
          })
        } catch (error) {
          console.error('Error deleting note:', error)
          res.status(500).json({
            error: 'Internal server error',
            details: error.message,
          })
        }
      }
    )

    // Send a ping to confirm a successful connection
    await client.db('admin').command({ ping: 1 })
    console.log(
      'Pinged your deployment. You successfully connected to MongoDB!'
    )
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close()
  }
}
run().catch(console.dir)

app.get('/', (req, res) => {
  res.send('<h1>career cokking</h1>')
})
app.listen(port, () => {
  console.log(`Career Code server is running on port http://localhost:${port}`)
})
