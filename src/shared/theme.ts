export const THEME_BONUS = 2;
export const THEME_ORDER = ["animals", "food", "nature", "sports", "music", "objects"] as const;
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
  sports: {
    name: "Sports",
    wordLabel: "sports word",
    words: themeWords(`ace agility archery arena assist athlete athletic athletics attack badminton
     ball baseball basket basketball bat batter batting bench biathlon bicycle
     biking block blocker bobsled bocce bowling boxer boxing bracket breakaway
     bunt catcher center champion club coach coaching comeback contest court
     coxswain cricket crossbar cycling darts defender defense discus dive diver
     diving doubles dribble drive driver duel dunk endurance epee equestrian
     fencing field final finalist fitness flag football forehand foul freestyle
     frisbee fumble game gear goal goalie golf golfer gridiron gymnast halftime
     handball handicap helmet hockey homer hurdle hurdler inning javelin jersey
     jog jogging judo jumper karate kayak kayaker kick kickball kicker lacrosse
     lane league lift lifter lineup luge marathon match medal medley meet mitt
     motocross netball offense official opponent overtime paddle paddling par
     penalty pentathlon pitch pitcher pitching playoff pole polo pool puck punt
     putt putter race racer racing racket rally rebound referee relay rematch
     rink row rowing rugby runner running sailing score scorer scrimmage seed
     semifinal serve server shot shuttle skateboard skating ski skier skiing
     slalom soccer softball sprint sprinter squash stadium striker stroke
     substitute surf surfer surfing swim swimmer swimming tackle taekwondo target
     team tennis throw thrower tie timeout tournament track trainer triathlon
     trophy umpire uniform varsity vault victory volley volleyball walk walker
     walking workout wrestle wrestler wrestling yard yardage yoga`),
  },
  music: {
    name: "Music",
    wordLabel: "music word",
    words: themeWords(`accordion acoustic alto anthem aria audition ballad band banjo bar baritone
     bass bassoon beat bebop bell blues bongo brass bugle cabaret cadence
     canon cantata cello chant choir chord chorus clarinet classic concert
     concerto conductor conga cornet country cymbal dance disc disco djembe dobro
     drum drummer drums duet dulcimer dynamic echo encore ensemble etude fiddle
     fiddler flautist flute flutist folk forte freestyle fugue funk gamelan genre
     gig gong gospel groove guitar guitarist harmonica harmony harp headliner
     horn hymn hymnal improv interval intro jazz jingle jive kazoo key keyboard
     keynote koto lead ledger libretto lilt lyric lyrics madrigal mambo mandolin
     maraca march marimba melody metal meter mezzo mic microphone minuet mix mono
     motet music musical musician mute nocturne note oboe octave opera opus
     orchestra organ organist overture panpipe pedal performer pianist piano
     piccolo pipe pitch pizzicato polka pop prelude presto quartet quintet
     ragtime rap rapper record recorder refrain reggae remix reprise requiem rest
     rhythm riff rock rondo rumba salsa samba saxophone scale scat score shaker
     shanty sharp sheet singer singing sitar ska snare solo sonata song soprano
     soul sound staccato stage strings suite symphony tambourine tango tempo
     tenor timbre timpani tone tonic track treble tremolo trio trombone trumpet
     tuba tune tuning ukulele upright verse vibrato viola violin violinist vocal
     vocalist waltz whistle woodwind xylophone yodel zither`),
  },
  objects: {
    name: "Objects",
    wordLabel: "everyday object",
    words: themeWords(`adapter alarm album appliance apron armchair ashtray backpack badge bag
     basin basket battery bed bell belt bench binder blanket blinds board book
     bookcase bottle bowl box bracelet broom brush bucket buckle bulb button
     cabinet cable calculator calendar camera can candle canister cap carpet cart
     case chain chair charger chest chopstick clip clock cloth coaster comb
     compass computer cooler cord cork couch counter cup curtain cushion cutter
     desk diary dish dishwasher door drawer drill envelope eraser fan faucet
     figurine file flashlight flask fork frame fridge funnel gadget glove goggles
     grater hanger hat headphones heater helmet hinge hook hose iron jar jug
     kettle key keyboard keypad knife knob ladder ladle lamp lantern laptop latch
     leash lens lighter lock locker magnet marker mat mattress mirror monitor mop
     mouse mug nail napkin necklace needle notebook opener oven package pad
     paintbrush pan paper paperback pen pencil phone photo piano pillow pin
     pitcher plate plug pot pouch printer projector purse puzzle quilt radio rake
     razor remote ribbon ring roller rope ruler saddle sandal saucer scale scarf
     scissors scoop screen shelf shoe shovel sink soap sock sofa spatula
     speaker sponge spoon stapler stool stove strainer straw suitcase switch
     table tablet tape teapot telephone television thimble thread timer toaster
     toolbox torch towel tray trivet tumbler umbrella urn vacuum vase vest wallet
     wardrobe washer watch whisk whistle wrench yarn zipper`),
  },
} satisfies Record<ThemeId, { name: string; wordLabel: string; words: ReadonlySet<string> }>;

export function formatThemeBonus(theme: ThemeId): string {
  return `+${THEME_BONUS} for ${THEMES[theme].wordLabel}s`;
}

export function getThemeWords(
  theme: ThemeId | undefined,
  words: readonly string[],
): string[] {
  if (!theme) return [];
  const matches = THEMES[theme].words;
  return [...new Set(words.filter((word) => matches.has(word)))];
}
