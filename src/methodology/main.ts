import { mount } from 'svelte';
import '../app.css';
import Methodology from './Methodology.svelte';

const target = document.getElementById('app');
if (target) mount(Methodology, { target });
