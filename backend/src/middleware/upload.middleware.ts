import multer from 'multer'

export const importUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const name = file.originalname.toLowerCase()
    const ok
      = name.endsWith('.csv')
        || name.endsWith('.xlsx')
        || name.endsWith('.xls')
        || file.mimetype.includes('csv')
        || file.mimetype.includes('sheet')
        || file.mimetype.includes('excel')
    cb(null, ok)
  },
})
