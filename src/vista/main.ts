import { mount } from 'svelte';
import '../app.css';
import Vista from './Vista.svelte';

const target = document.getElementById('app');
if (target) mount(Vista, { target });
