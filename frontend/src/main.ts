import { createPinia } from 'pinia';
import { createApp } from 'vue';
import App from './App.vue';
import { router } from './router';
import { registerUnauthorizedHandler } from './services/api';
import { useAuthStore } from './stores/auth.store';
import './style.css';

const app = createApp(App);
const pinia = createPinia();

app.use(pinia);
app.use(router);

const authStore = useAuthStore(pinia);
registerUnauthorizedHandler(() => {
  authStore.logout();
  if (router.currentRoute.value.path !== '/login') {
    void router.push('/login');
  }
});

app.mount('#app');
