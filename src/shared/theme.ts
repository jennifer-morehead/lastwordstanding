export const THEME_BONUS = 2;
export const THEME_ORDER = ["animals", "food", "nature"] as const;
export type ThemeId = (typeof THEME_ORDER)[number];

function themeWords(words: string): ReadonlySet<string> {
  return new Set(words.trim().toUpperCase().split(/\s+/));
}

export const THEMES = {
  animals: {
    name: "Animals",
    wordLabel: "animal word",
    words: themeWords(`aardvark alligator alpaca ant anteater antelope ape armadillo badger bat bear
     beaver bee bison boar buffalo butterfly camel cat cheetah chimpanzee cougar
     cow coyote crab crocodile crow deer dog dolphin donkey dove dragonfly duck
     eagle eel elephant elk emu falcon ferret finch fish flamingo fly fox frog
     gecko giraffe goat goldfish goose gorilla hamster hare hawk hedgehog heron
     hippo horse hound hyena iguana impala jackal jaguar jay jellyfish kangaroo
     kiwi koala lemur leopard lion lizard llama lobster lynx macaw manatee mink
     mole monkey moose moth mouse mule newt octopus ocelot orca ostrich otter owl
     ox oyster panda parrot pelican penguin pheasant pig pigeon pony porcupine
     possum puffin quail rabbit raccoon ram rat raven reindeer rhino robin salmon
     seal shark sheep shrimp skunk sloth snail snake sparrow spider squid squirrel
     stork swan tiger toad trout turkey turtle urchin vole vulture walrus wasp
     weasel whale wolf wombat woodpecker worm wren yak zebra`),
  },
  food: {
    name: "Food",
    wordLabel: "food word",
    words: themeWords(`almond anchovy apple apricot artichoke asparagus avocado bagel banana barley
     basil bean beef beet berry biscuit blackberry blueberry bread brisket
     broccoli broth brownie bun butter cabbage cake candy cantaloupe carrot cashew
     cassava celery cereal cheese cherry chickpea chili chips chocolate chowder
     cinnamon clementine cocoa coconut coffee cookie corn cracker cranberry cream
     cucumber cumin curry custard date daikon dill donut dough dumpling egg
     eggplant endive espresso fig flatbread flour focaccia garlic ginger granola
     grape grapefruit gravy guava habanero ham hazelnut honey hummus jalapeno jam
     jelly jerky kale kebab ketchup kiwi kohlrabi kumquat lamb lasagna leek lemon
     lentil lettuce lime lobster lychee macaroni mango maple melon millet mint
     miso mozzarella muffin mushroom mussel mustard nectarine noodle nutmeg oats
     okra olive omelet onion orange oregano oyster pancake papaya parsley parsnip
     pasta pastry pea peach peanut pear pecan pepper pickle pie pineapple
     pistachio pita pizza plum popcorn pork potato pretzel pudding pumpkin quiche
     quinoa radish raisin raspberry ravioli relish rice rosemary rye saffron sage
     salad salmon salsa sandwich sardine sausage scallion sesame shallot shrimp
     sorbet soup spinach squash steak stew strawberry sugar sushi syrup taco thyme
     tofu tomato tortilla trout tuna turkey turmeric turnip vanilla veal vinegar
     waffle walnut wasabi watercress watermelon wheat yam yogurt zucchini`),
  },
  nature: {
    name: "Nature",
    wordLabel: "nature word",
    words: themeWords(`acorn air aloe alpine amber ash aspen aurora avalanche bamboo banyan basalt
     bay beach beech birch bluff bog boulder branch breeze brook bud bush cactus
     canyon cascade cave cedar chalk clay cliff cloud clover coal coast comet
     conifer coral cosmos creek cypress daffodil daisy dandelion delta desert dew
     driftwood dune dust earth ebony eclipse elm estuary evergreen fault fern
     field fir flood flora flower fog forest fossil frost fungus gale galaxy
     garden geyser glacier glade gorge granite grass gravel grove gully hail
     hawthorn heath heather hemlock hill hollow horizon hurricane hyacinth ice
     iceberg icicle inlet iris island islet ivy jasmine juniper kelp lagoon lake
     larch lava lavender leaf lichen lilac lily limestone lotus magnolia mangrove
     maple marsh meadow meteor mist moon moss mountain mud nebula nettle oak oasis
     ocean orchid palm pebble pine planet pollen pond poplar prairie pumice quartz
     rain rainbow rapids ravine reed reef ridge river rock rose sand sandstone sap
     savanna sea sequoia shale shore shrub sky slate snow soil spring spruce star
     stem stone storm stream stump summit swamp thicket thorn thunder tide timber
     tornado tree tributary tundra valley vine violet volcano wave waterfall weed
     wetland willow wind woodland yew yucca zinc`),
  },
} satisfies Record<ThemeId, { name: string; wordLabel: string; words: ReadonlySet<string> }>;

export function formatThemeBonus(theme: ThemeId): string {
  return `+${THEME_BONUS} bonus points per ${THEMES[theme].wordLabel}`;
}

export function getThemeWords(
  theme: ThemeId | undefined,
  words: readonly string[],
): string[] {
  if (!theme) return [];
  const matches = THEMES[theme].words;
  return [...new Set(words.filter((word) => matches.has(word)))];
}
