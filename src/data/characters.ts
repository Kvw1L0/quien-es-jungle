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
    id: 'amy-winehouse',
    name: 'Amy Winehouse',
    gender: 'F',
    category: 'Música',
    hint: 'Voz icónica del soul y jazz británico ("Back to Black")',
    image: '/characters/Amy Winehouse.jpg',
  },
  {
    id: 'elvis-presley',
    name: 'Elvis Presley',
    gender: 'M',
    category: 'Música',
    hint: 'El Rey del Rock and Roll',
    image: '/characters/Elvis Presley.jpg',
  },
  {
    id: 'gustavo-cerati',
    name: 'Gustavo Cerati',
    gender: 'M',
    category: 'Música',
    hint: 'Líder de Soda Stereo y leyenda del rock en español',
    image: '/characters/Gustavo Cerati.jpg',
  },
  {
    id: 'jennifer-lopez',
    name: 'Jennifer López',
    gender: 'F',
    category: 'Música y Cine',
    hint: 'Estrella global del pop y el cine ("JLo")',
    image: '/characters/Jennifer López.jpg',
  },
  {
    id: 'kurt-cobain',
    name: 'Kurt Cobain',
    gender: 'M',
    category: 'Música',
    hint: 'Vocalista y guitarrista de Nirvana',
    image: '/characters/Kurt Cobain.jpg',
  },
  {
    id: 'madona',
    name: 'Madona',
    gender: 'F',
    category: 'Música',
    hint: 'La Reina del Pop',
    image: '/characters/Madona.jpg',
  },
  {
    id: 'michael-jackson',
    name: 'Michael Jackson',
    gender: 'M',
    category: 'Música',
    hint: 'El Rey del Pop ("Thriller")',
    image: '/characters/Michael Jackson.jpg',
  },
  {
    id: 'mick-jagger',
    name: 'Mick Jagger',
    gender: 'M',
    category: 'Música',
    hint: 'Vocalista de The Rolling Stones',
    image: '/characters/Mick Jagger.jpg',
  },
  {
    id: 'ricky-martin',
    name: 'Ricky Martin',
    gender: 'M',
    category: 'Música',
    hint: 'Ícono puertorriqueño del pop latino',
    image: '/characters/Ricky Martin.jpg',
  },
  {
    id: 'rihana',
    name: 'Rihana',
    gender: 'F',
    category: 'Música',
    hint: 'Estrella del pop y R&B ("Umbrella")',
    image: '/characters/Rihana.jpg',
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
  'Julia Roberts',
  'Nicole Kidman',
  'Sandra Bullock',
  'Cate Blanchett',
  'Charlize Theron',
  'Sofía Vergara',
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
 * Picks 5 random characters from the uploaded celebrity pool and fills the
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
