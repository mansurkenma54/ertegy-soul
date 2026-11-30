export const projectHash = '#smart-green-home';
export const projectPath = '/assets/images/project/';

const spreads = [
  ['The Three Little Pigs and the Smart Green Home', 'A new storybook based on a traditional English tale. Plan. Test. Work together.', 'Pip, Pop and Pam outside a brick home with a solar panel and rainwater tank.'],
  ['A New Challenge', 'Pip, Pop and Pam lived near a windy hill. Their school announced a Green Home Challenge. Each pig had to build a small house that saved energy and stayed safe in strong wind. “Be creative,” said their teacher, “but test every idea.”', 'The three siblings sketch a house by the windy hill.'],
  ['Pip Builds Fast', 'Pip wanted to finish first. He tied dry grass and cardboard around a light frame. The house looked lovely, but he did not test it. That night the Wolf Wind rushed down the hill. WHOOSH! The walls shook and fell. Pip was safe, but his house was not.', 'Pip stands beside his dry-grass and cardboard house as the wind picks up.'],
  ['Pop Writes Test Notes', 'Pop used bright recycled plastic panels. He made a clever shape, yet he forgot shade, air holes and strong joints. The sun made the room very hot. Then rain came through one loose corner. Pop wrote the problems in his notebook instead of hiding them.', 'Pop writes in a notebook beside his blue recycled-panel house in the rain.'],
  ['Pam Plans and Tests', 'Pam made a plan. She used a strong wooden frame, brick walls, roof insulation, solar panels and a rainwater tank. She checked every joint. When the Wolf Wind came, the house stayed firm. Pam invited her brothers inside and showed her test list.', 'Pam checks a brick wall below the solar roof beside a rainwater tank.'],
  ['They Build Together', 'The three pigs rebuilt one home together. Pip added warm straw insulation. Pop designed safe recycled windows. Pam checked strength and energy use. Their smart green home was strong, bright and friendly to nature.', 'Pip, Pop and Pam lift a recycled window into the brick home they built together.']
];

export const projectStory = {
  id: 'three-little-pigs-green-home',
  title: spreads[0][0],
  language: 'English',
  topic: 'Planning, testing and teamwork',
  source: 'project',
  setting: 'village',
  characters: [{ name: 'Pip' }, { name: 'Pop' }, { name: 'Pam' }],
  pages: spreads.map(([heading, text, illustration_prompt]) => ({ heading, text, illustration_prompt, emoji: '🏡' })),
  moral: 'Technology is a helper. Good results come from planning, testing and teamwork.'
};

export const isProjectStory = story => story?.id === projectStory.id;
