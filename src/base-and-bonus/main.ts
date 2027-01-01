import { mount } from 'svelte';
import '../app.css';
import BaseAndBonus from './BaseAndBonus.svelte';

const target = document.getElementById('app');
if (target) mount(BaseAndBonus, { target });
