import { createBdd } from 'playwright-bdd';
import { test as motor } from './motor';

export const test = motor;

export const { Given, When, Then } = createBdd(test);
