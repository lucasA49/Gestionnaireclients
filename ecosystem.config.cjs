// Configuration pm2 (gestionnaire de processus) pour la production :
//   pm2 start ecosystem.config.cjs && pm2 save && pm2 startup
module.exports = {
  apps: [
    {
      name: 'gestion-clients',
      cwd: './server',
      script: 'src/server.js',
      node_args: '--env-file-if-exists=.env',
      env: { NODE_ENV: 'production' },
      // Une seule instance : la limitation de débit et la sauvegarde planifiée sont en mémoire
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '400M',
      kill_timeout: 12000, // laisse le temps à l'arrêt propre (10 s)
      restart_delay: 3000,
      time: true,
    },
  ],
}
