export type Gender = 'M' | 'F';

export interface Character {
  id: string;
  name: string;
  gender: Gender;
  category: string;
  hint: string;
  image: string;
}

export const CHARACTER_POOL: Character[] = [
  {
    id: 'george-clooney',
    name: 'George Clooney',
    gender: 'M',
    category: 'Cine',
    hint: 'Protagonista de Ocean’s Eleven y ganador del Óscar',
    image: '/characters/George Clooney.jpg',
  },
  {
    id: 'jennifer-lopez',
    name: 'Jennifer Lopez',
    gender: 'F',
    category: 'Cine y Música',
    hint: 'Estrella global del cine y el pop ("JLo")',
    image: '/characters/jennifer lopez.jpg',
  },
  {
    id: 'jim-carrey',
    name: 'Jim Carrey',
    gender: 'M',
    category: 'Cine',
    hint: 'Ícono de la comedia ("La Máscara", "The Truman Show")',
    image: '/characters/jim carrey.jpg',
  },
  {
    id: 'john-travolta',
    name: 'John Travolta',
    gender: 'M',
    category: 'Cine',
    hint: 'Protagonista de "Grease", "Fiebre de Sábado por la Noche" y "Pulp Fiction"',
    image: '/characters/john travolta.jpg',
  },
  {
    id: 'julia-roberts',
    name: 'Julia Roberts',
    gender: 'F',
    category: 'Cine',
    hint: 'Ganadora del Óscar, protagonista de "Mujer Bonita"',
    image: '/characters/julia roberts.jpg',
  },
  {
    id: 'nicholas-cage',
    name: 'Nicholas Cage',
    gender: 'M',
    category: 'Cine',
    hint: 'Actor ganador del Óscar ("Contracara", "La Leyenda del Tesoro Perdido")',
    image: '/characters/nicholas cage.webp',
  },
  {
    id: 'tom-hanks',
    name: 'Tom Hanks',
    gender: 'M',
    category: 'Cine',
    hint: 'Doble ganador del Óscar ("Forrest Gump", "Náufrago")',
    image: '/characters/tom hanks.jpg',
  },
];

const MALE_ACTORS: string[] = [
  'Pedro Pascal',
  'Brad Pitt',
  'Leonardo DiCaprio',
  'Keanu Reeves',
  'Johnny Depp',
  'Tom Cruise',
  'Will Smith',
  'Robert Downey Jr.',
  'Denzel Washington',
  'Ryan Gosling',
  'Joaquin Phoenix',
  'Antonio Banderas',
  'Javier Bardem',
  'Ricardo Darín',
  'Gael García Bernal',
  'Chris Hemsworth',
  'Morgan Freeman',
  'Al Pacino',
];

const FEMALE_ACTRESSES: string[] = [
  'Scarlett Johansson',
  'Margot Robbie',
  'Angelina Jolie',
  'Meryl Streep',
  'Natalie Portman',
  'Emma Stone',
  'Penélope Cruz',
  'Salma Hayek',
  'Zendaya',
  'Anne Hathaway',
  'Nicole Kidman',
  'Sandra Bullock',
  'Cate Blanchett',
  'Charlize Theron',
  'Sofía Vergara',
  'Cameron Diaz',
];

export const ROUNDS_PER_GAME = 5;
export const SECONDS_PER_ROUND = 15;

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface GameRound {
  character: Character;
  options: string[];
  distortion: 'pixelate' | 'blur' | 'swirl' | 'zoom';
}

const DISTORTIONS: GameRound['distortion'][] = ['pixelate', 'blur', 'swirl', 'zoom'];

/**
 * Picks 5 random characters from the uploaded pool and fills the
 * 3 wrong options with random actor/actress names matching the character's gender.
 */
export function buildGameRounds(count = ROUNDS_PER_GAME): GameRound[] {
  const selected = shuffleArray(CHARACTER_POOL).slice(0, count);

  return selected.map((character, idx) => {
    const distractorPool =
      character.gender === 'M' ? MALE_ACTORS : FEMALE_ACTRESSES;

    const distractors = shuffleArray(
      distractorPool.filter(
        (name) => name.toLowerCase() !== character.name.toLowerCase()
      )
    ).slice(0, 3);

    const options = shuffleArray([character.name, ...distractors]);
    const distortion = DISTORTIONS[idx % DISTORTIONS.length];

    return {
      character,
      options,
      distortion,
    };
  });
}
