import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { motionPlugin } from './lib/motion'
import { initPreferences } from './lib/preferences'
import { warmUpServer } from './services/api'
import { watchAppInstall } from './services/appInstall'
import { startProgressSync } from './services/progressSync'
import './assets/main.css'

initPreferences()
warmUpServer()
startProgressSync()
watchAppInstall()

const app = createApp(App)

app.use(router)
app.use(motionPlugin)

app.mount('#app')
