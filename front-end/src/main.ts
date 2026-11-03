import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { motionPlugin } from './lib/motion'
import { initPreferences } from './lib/preferences'
import './assets/main.css'

initPreferences()

const app = createApp(App)

app.use(router)
app.use(motionPlugin)

app.mount('#app')
