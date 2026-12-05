import { seedDefaultAdmin } from './seed.js'

seedDefaultAdmin()
  .then(() => {
    console.log('Seed finished')
    process.exit(0)
  })
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
