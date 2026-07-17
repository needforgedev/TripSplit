import type { ExpenseCategory } from '../domain/types';

export interface TripTemplate {
  id: string;
  name: string;
  emoji: string;
  blurb: string;
  /** Categories this kind of trip usually needs (all categories stay available). */
  categories: ExpenseCategory[];
  /** Suggested starting budget — editable, clearly a suggestion. */
  suggestedBudgetCents: number;
  packing: string[];
}

export const TEMPLATES: TripTemplate[] = [
  {
    id: 'baseball',
    name: 'Youth Baseball',
    emoji: '⚾',
    blurb: 'Tournament weekends: hotel blocks, entry fees, team meals.',
    categories: ['lodging', 'fees', 'food', 'transport', 'equipment'],
    suggestedBudgetCents: 150000,
    packing: ['Uniforms ×2', 'Cleats + turf shoes', 'Cooler', 'Sunscreen', 'Folding chairs'],
  },
  {
    id: 'soccer',
    name: 'Soccer',
    emoji: '⚽',
    blurb: 'Away games and cup weekends with the squad.',
    categories: ['lodging', 'fees', 'food', 'transport'],
    suggestedBudgetCents: 120000,
    packing: ['Kits ×2', 'Shin guards', 'Water bottles', 'Snacks', 'First-aid kit'],
  },
  {
    id: 'basketball',
    name: 'Basketball',
    emoji: '🏀',
    blurb: 'AAU circuits and holiday tournaments.',
    categories: ['lodging', 'fees', 'food', 'transport'],
    suggestedBudgetCents: 110000,
    packing: ['Jerseys ×2', 'Court shoes', 'Compression gear', 'Tape', 'Chargers'],
  },
  {
    id: 'volleyball',
    name: 'Volleyball',
    emoji: '🏐',
    blurb: 'Multi-day tournaments, long gym days.',
    categories: ['lodging', 'fees', 'food', 'transport'],
    suggestedBudgetCents: 100000,
    packing: ['Knee pads', 'Extra socks', 'Day cooler', 'Portable seats', 'Team banner'],
  },
  {
    id: 'hockey',
    name: 'Hockey',
    emoji: '🏒',
    blurb: 'Rink time adds up fast — track it all.',
    categories: ['lodging', 'fees', 'food', 'transport', 'equipment'],
    suggestedBudgetCents: 180000,
    packing: ['Full gear bag', 'Skate guards', 'Stick ×2', 'Warm layers', 'Tape'],
  },
  {
    id: 'school',
    name: 'School Trip',
    emoji: '🎒',
    blurb: 'Class trips and band/orchestra travel.',
    categories: ['transport', 'lodging', 'food', 'activities'],
    suggestedBudgetCents: 60000,
    packing: ['Permission forms', 'Name tags', 'Packed lunches', 'Emergency contacts'],
  },
  {
    id: 'roadtrip',
    name: 'Road Trip',
    emoji: '🚗',
    blurb: 'Gas, motels and roadside meals with friends.',
    categories: ['transport', 'lodging', 'food', 'activities'],
    suggestedBudgetCents: 80000,
    packing: ['Playlists', 'Snack box', 'Phone mounts', 'Cash for tolls'],
  },
  {
    id: 'family',
    name: 'Family Vacation',
    emoji: '🏖️',
    blurb: 'The big one — keep every family square.',
    categories: ['lodging', 'transport', 'food', 'activities'],
    suggestedBudgetCents: 250000,
    packing: ['Passports/IDs', 'Beach gear', 'Medications', 'Chargers', 'Day bags'],
  },
];

export const templateById = (id: string | undefined) => TEMPLATES.find((t) => t.id === id);
