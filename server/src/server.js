import app from './app.js'

const PORT = process.env.PORT ?? 3000

// Express 5 transmet l'erreur (ex : port déjà utilisé) au callback de listen
app.listen(PORT, (err) => {
  if (err) {
    console.error(`Impossible de démarrer l'API sur le port ${PORT} :`, err.message)
    process.exit(1)
  }
  console.log(`API démarrée sur http://localhost:${PORT}`)
})
