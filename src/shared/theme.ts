export const ANIMAL_THEME = "animals";
export const THEME_NAME = "Animals";
export const THEME_BONUS = 2;

const animalWords = new Set(
  `aardvark alligator alpaca ant anteater antelope ape armadillo
   badger bat bear beaver bee bison boar buffalo butterfly
   camel cat cheetah chimpanzee cougar cow coyote crab crocodile crow
   deer dog dolphin donkey dove dragonfly duck eagle eel elephant elk emu
   falcon ferret finch fish flamingo fly fox frog gecko giraffe goat goldfish goose gorilla
   hamster hare hawk hedgehog heron hippo horse hound hyena iguana impala
   jackal jaguar jay jellyfish kangaroo kiwi koala lemur leopard lion lizard llama lobster lynx
   macaw manatee mink mole monkey moose moth mouse mule newt
   octopus ocelot orca ostrich otter owl ox oyster
   panda parrot pelican penguin pheasant pig pigeon pony porcupine possum puffin
   quail rabbit raccoon ram rat raven reindeer rhino robin
   salmon seal shark sheep shrimp skunk sloth snail snake sparrow spider squid squirrel stork swan
   tiger toad trout turkey turtle urchin vole vulture
   walrus wasp weasel whale wolf wombat woodpecker worm wren yak zebra`
    .trim()
    .toUpperCase()
    .split(/\s+/),
);

export function findThemeWord(
  theme: typeof ANIMAL_THEME | undefined,
  words: readonly string[],
): string | undefined {
  return theme === ANIMAL_THEME
    ? words.find((word) => animalWords.has(word))
    : undefined;
}
