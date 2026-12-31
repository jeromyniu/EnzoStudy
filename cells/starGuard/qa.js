// 图示词、数量、提问、短答键、干扰项、完整答句。报告和存档按复合题面区分同问异图。
const guardQaRows = [
  ["obj01", "apple", 1, "What is it?", "apple", "pear", "It's an apple."],
  ["obj02", "pear", 1, "What is it?", "pear", "banana", "It's a pear."],
  ["obj03", "cat", 1, "What is it?", "cat", "dog", "It's a cat."],
  ["obj04", "dog", 1, "What is it?", "dog", "rabbit", "It's a dog."],
  ["num01", "fish", 3, "How many fish do you see?", "3", "2", "I see three fish."],
  ["num02", "fish", 2, "How many fish do you see?", "2", "1", "I see two fish."],
  ["num03", "apple", 1, "How many apples do you see?", "1", "2", "I see one apple."],
  ["num04", "apple", 2, "How many apples do you see?", "2", "3", "I see two apples."],
  ["yn01", "dog", 1, "Is it a cat?", "No", "Yes", "No, it isn't. It's a dog."],
  ["yn02", "cat", 1, "Is it a cat?", "Yes", "No", "Yes, it is."],
  ["yn03", "pear", 1, "Is it an apple?", "No", "Yes", "No, it isn't. It's a pear."],
  ["yn04", "apple", 1, "Is it an apple?", "Yes", "No", "Yes, it is."],
  ["obj201", "rabbit", 1, "Is it a rabbit?", "Yes", "No", "Yes, it is."],
  ["obj202", "duck", 1, "Is it a rabbit?", "No", "Yes", "No, it's a duck."],
  ["obj203", "train", 1, "Is it a bus?", "No", "Yes", "No, it's a train."],
  ["obj204", "bus", 1, "Is it a bus?", "Yes", "No", "Yes, it is."],
  ["obj205", "pencil", 1, "What is it?", "pencil", "ruler", "It's a pencil."],
  ["obj206", "ruler", 1, "What is it?", "ruler", "pencil", "It's a ruler."],
  ["obj207", "banana", 1, "What is it?", "banana", "lemon", "It's a banana."],
  ["obj208", "lemon", 1, "What is it?", "lemon", "banana", "It's a lemon."],
  ["num201", "star", 3, "How many stars do you see?", "3", "2", "I see three stars."],
  ["num202", "star", 1, "How many stars do you see?", "1", "3", "I see one star."],
  ["num203", "duck", 2, "How many ducks do you see?", "2", "3", "I see two ducks."],
  ["num204", "duck", 1, "How many ducks do you see?", "1", "2", "I see one duck."],
  ["num205", "car", 2, "How many cars do you see?", "2", "1", "I see two cars."],
  ["num206", "car", 3, "How many cars do you see?", "3", "2", "I see three cars."],
  ["num207", "balloon", 1, "How many balloons are there?", "1", "2", "There's one balloon."],
  ["num208", "balloon", 3, "How many balloons are there?", "3", "1", "There are three balloons."],
  ["col01", "red", 1, "What color is it?", "red", "blue", "It's red."],
  ["col02", "green", 1, "What color is it?", "green", "blue", "It's green."],
  ["col03", "blue", 1, "What color is it?", "blue", "red", "It's blue."],
  ["col04", "blue", 1, "Is the circle green?", "No", "Yes", "No, it's blue."],
  ["col05", "red", 1, "Is the circle red?", "Yes", "No", "Yes, it is."],
  ["col06", "green", 1, "Is the circle blue?", "No", "Yes", "No, it's green."],
  ["animal01", "penguin", 1, "Can it fly?", "No", "Yes", "No, it can't."],
  ["animal02", "penguin", 1, "Can it swim?", "Yes", "No", "Yes, it can."],
  ["animal03", "penguin", 1, "Is it a bird?", "Yes", "No", "Yes, it is."],
  ["animal04", "frog", 1, "Can it jump?", "Yes", "No", "Yes, it can."],
  ["animal05", "frog", 1, "Can it fly?", "No", "Yes", "No, it can't."],
  ["animal06", "elephant", 1, "Can it fly?", "No", "Yes", "No, it can't."],
  ["animal07", "bee", 1, "Can it fly?", "Yes", "No", "Yes, it can."],
  ["animal08", "snake", 1, "Does it have legs?", "No", "Yes", "No, it doesn't."],
  ["use01", "pencil", 1, "Can you draw with it?", "Yes", "No", "Yes, I can."],
  ["use02", "umbrella", 1, "Is it for brushing teeth?", "No", "Yes", "No, it's for keeping dry."],
  ["use03", "toothbrush", 1, "Is it for brushing teeth?", "Yes", "No", "Yes, it is."],
  ["use04", "spoon", 1, "Can you eat soup with it?", "Yes", "No", "Yes, I can."],
  ["use05", "spoon", 1, "Is it for cutting paper?", "No", "Yes", "No, it isn't."],
  ["use06", "scissors", 1, "Is it for cutting paper?", "Yes", "No", "Yes, it is."],
  ["use07", "chair", 1, "Is it for telling time?", "No", "Yes", "No, it's for sitting on."],
  ["use08", "clock", 1, "Is it for cutting paper?", "No", "Yes", "No, it tells the time."],
  ["weather01", "rain", 1, "Is it sunny?", "No", "Yes", "No, it's raining."],
  ["weather02", "sun", 1, "Is it sunny?", "Yes", "No", "Yes, it is."],
  ["weather03", "snowy", 1, "Is it snowing?", "Yes", "No", "Yes, it is."],
  ["weather04", "happy", 1, "Does this face look sad?", "No", "Yes", "No, it looks happy."],
  ["weather05", "sad", 1, "Does this face look sad?", "Yes", "No", "Yes, it does."],
  ["weather06", "angry", 1, "Does this face look happy?", "No", "Yes", "No, it looks angry."],
  ["pos01", "inside", 1, "Is the ball in the box?", "Yes", "No", "Yes, it is."],
  ["pos02", "on", 1, "Is the ball in the box?", "No", "Yes", "No, it's on the box."],
  ["pos03", "under", 1, "Is the ball under the box?", "Yes", "No", "Yes, it is."],
  ["pos04", "inside", 1, "Is the ball on the box?", "No", "Yes", "No, it's in the box."],
  ["advOrder01", "cat dog fox", 1, "Who is between the cat and the fox?", "dog", "fox", "The dog is in the middle."],
  ["advOrder02", "fox dog cat", 1, "Who is just left of the dog?", "fox", "cat", "The fox is on the left."],
  ["advOrder03", "dog cat fox", 1, "Who is second from the right?", "cat", "dog", "The cat is second from the right."],
  ["advOrder04", "bus car train", 1, "What comes just after the bus?", "car", "train", "The car comes after the bus."],
  ["advOrder05", "bus car train", 1, "What comes just before the car?", "bus", "train", "The bus comes before the car."],
  ["advOrder06", "star moon sun", 1, "What's right of the moon?", "sun", "star", "The sun is on the right."],
  ["advCount01", "apple pear apple", 1, "How many are not apples?", "1", "2", "Only one isn't an apple."],
  ["advCount02", "cat dog cat", 1, "Are there fewer dogs than cats?", "Yes", "No", "Yes, there are."],
  ["advCount03", "cat dog cat", 1, "Are there more dogs than cats?", "No", "Yes", "No, there are more cats."],
  ["advCount04", "fish fish duck", 1, "One fish swims away. How many fish are left?", "1", "2", "One fish is left."],
  ["advCount05", "star moon star", 1, "Add one star. How many stars now?", "3", "2", "There will be three stars."],
  ["advCount06", "bus car car", 1, "How many cars, not buses?", "2", "3", "There are two cars."],
  ["advCompare01", "rabbit turtle", 1, "Which usually runs faster?", "rabbit", "turtle", "The rabbit runs faster."],
  ["advCompare02", "elephant mouse", 1, "Which weighs less?", "mouse", "elephant", "The mouse weighs less."],
  ["advCompare03", "giraffe goat", 1, "Which has a longer neck?", "giraffe", "goat", "The giraffe has a longer neck."],
  ["advCompare04", "bus bike", 1, "Which carries more people?", "bus", "bike", "The bus carries more people."],
  ["advCompare05", "bee butterfly", 1, "Which makes honey from nectar?", "bee", "butterfly", "The bee makes honey."],
  ["advCompare06", "ice fire", 1, "Which one is colder?", "ice", "fire", "The ice is colder."],
  ["advClue01", "penguin owl", 1, "I swim but can't fly. Who am I?", "penguin", "owl", "I'm a penguin."],
  ["advClue02", "bee penguin", 1, "I'm a bird but I can't fly. Who am I?", "penguin", "bee", "I'm a penguin."],
  ["advClue03", "bat owl", 1, "I can fly but I'm not a bird. Who am I?", "bat", "owl", "I'm a bat."],
  ["advClue04", "whale shark", 1, "I swim and breathe air. Who am I?", "whale", "shark", "I'm a whale."],
  ["advClue05", "spider ant", 1, "I have eight legs, not six. Who am I?", "spider", "ant", "I'm a spider."],
  ["advClue06", "zebra tiger", 1, "I'm a striped cat. Who am I?", "tiger", "zebra", "I'm a tiger."],
  ["advTime01", "book ball", 1, "I read before I play. What comes first?", "book", "ball", "I read first."],
  ["advTime02", "book ball", 1, "I read before I play. What comes last?", "ball", "book", "I play last."],
  ["advTime03", "milk bread", 1, "I drink after I eat. What comes first?", "bread", "milk", "I eat first."],
  ["advTime04", "milk bread", 1, "I eat after I drink. What comes first?", "milk", "bread", "I drink first."],
  ["advTime05", "bike bus", 1, "First a bike, then a bus. What came last?", "bus", "bike", "The bus came last."],
  ["advTime06", "bike bus", 1, "First a bike, then a bus. What came first?", "bike", "bus", "The bike came first."],
  ["advChange01", "apple pear", 1, "I chose a pear but got an apple. What did I get?", "apple", "pear", "I got an apple."],
  ["advChange02", "apple pear", 1, "I chose a pear but got an apple. What did I pick?", "pear", "apple", "I picked the pear."],
  ["advChange03", "red blue", 1, "Stop on red. Go on blue. I stop. Which color?", "red", "blue", "Red means stop."],
  ["advChange04", "red blue", 1, "Stop on red. Go on blue. I go. Which color?", "blue", "red", "Blue means go."],
  ["advChange05", "cat dog", 1, "Mia has a cat. Ben has a dog. Which is Ben's?", "dog", "cat", "Ben has the dog."],
  ["advChange06", "cat dog", 1, "Mia has a cat. Ben has a dog. Which is Mia's?", "cat", "dog", "Mia has the cat."],
  ["advLogic01", "dog fox cat", 1, "Cat beats Dog. Dog beats Fox. Who wins?", "cat", "dog", "Cat wins the race."],
  ["advLogic02", "dog fox cat", 1, "Cat beats Dog. Dog beats Fox. Who is last?", "fox", "dog", "Fox comes last."],
  ["advLogic03", "red green blue", 1, "Not red or blue. Which color is left?", "green", "blue", "Green is left."],
  ["advLogic04", "red green blue", 1, "Not green or blue. Which color is left?", "red", "green", "Red is left."],
  ["advLogic05", "cat dog", 1, "Sam has one pet. It isn't a dog. What is it?", "cat", "dog", "Sam has the cat."],
  ["advLogic06", "cat dog", 1, "Sam has one pet. It isn't a cat. What is it?", "dog", "cat", "Sam has the dog."],
  ["advStory01", "apple pear", 1, "I ate my pear. Which fruit is left?", "apple", "pear", "The apple is left."],
  ["advStory02", "apple pear", 1, "I ate my apple. Which fruit is left?", "pear", "apple", "The pear is left."],
  ["advStory03", "duck duck fish", 1, "One duck leaves. How many animals now?", "2", "1", "Two animals are left."],
  ["advStory04", "duck duck fish", 1, "One duck leaves. How many ducks now?", "1", "2", "One duck is left."],
  ["advStory05", "book ball", 1, "I can take one toy, but no books. Which?", "ball", "book", "I can take the ball."],
  ["advStory06", "book ball", 1, "I can't take toys. What can I read?", "book", "ball", "I can read the book."],
  ["prepIn01", "basketA", 1, "Which animal is in the basket?", "cat", "dog", "The cat is in the basket."],
  ["prepIn02", "basketB", 1, "Which animal is in the basket?", "dog", "cat", "The dog is in the basket."],
  ["prepOn01", "tableA", 1, "Which animal is on the table?", "dog", "cat", "The dog is on the table."],
  ["prepOn02", "tableB", 1, "Which animal is on the table?", "cat", "dog", "The cat is on the table."],
  ["prepUnder01", "tableA", 1, "Which animal is under the table?", "cat", "dog", "The cat is under the table."],
  ["prepUnder02", "tableB", 1, "Which animal is under the table?", "dog", "cat", "The dog is under the table."],
  ["prepBehind01", "treeA", 1, "Which animal is behind the tree?", "rabbit", "cat", "The rabbit is behind the tree."],
  ["prepBehind02", "treeB", 1, "Which animal is behind the tree?", "cat", "rabbit", "The cat is behind the tree."],
  ["prepBeside01", "chairA", 1, "Which animal is beside the chair?", "dog", "cat", "The dog is beside the chair."],
  ["prepBeside02", "chairB", 1, "Which animal is beside the chair?", "cat", "dog", "The cat is beside the chair."],
  ["prepAbove01", "lineA", 1, "Which shape is above the line?", "star", "moon", "The star is above the line."],
  ["prepAbove02", "lineB", 1, "Which shape is above the line?", "moon", "star", "The moon is above the line."],
  ["prepBelow01", "lineA", 1, "Which shape is below the line?", "moon", "star", "The moon is below the line."],
  ["prepBelow02", "lineB", 1, "Which shape is below the line?", "star", "moon", "The star is below the line."],
  ["prepBetween01", "boxesA", 1, "Which animal is between the boxes?", "duck", "frog", "The duck is between the boxes."],
  ["prepBetween02", "boxesB", 1, "Which animal is between the boxes?", "frog", "duck", "The frog is between the boxes."],
  ["prepAmong01", "flowersA", 1, "Which animal is among the flowers?", "rabbit", "cat", "The rabbit is among the flowers."],
  ["prepAmong02", "flowersB", 1, "Which animal is among the flowers?", "cat", "rabbit", "The cat is among the flowers."],
  ["prepAround01", "starsA", 1, "Are the stars around the moon?", "Yes", "No", "Yes, they are around the moon."],
  ["prepAround02", "starsB", 1, "Are the stars around the moon?", "No", "Yes", "No, they are on one side of the moon."],
  ["prepInto01", "ballEnter", 1, "Does the ball roll into the box?", "Yes", "No", "Yes, it rolls into the box."],
  ["prepInto02", "ballExit", 1, "Does the ball roll into the box?", "No", "Yes", "No, it rolls out of the box."],
  ["prepOutOf01", "ballEnter", 1, "Does the ball roll out of the box?", "No", "Yes", "No, it rolls into the box."],
  ["prepOutOf02", "ballExit", 1, "Does the ball roll out of the box?", "Yes", "No", "Yes, it rolls out of the box."],
  ["prepTowards01", "far", 1, "Does the ball roll towards the box?", "No", "Yes", "No, it rolls away from the box."],
  ["prepTowards02", "near", 1, "Does the ball roll towards the box?", "Yes", "No", "Yes, it rolls towards the box."],
  ["prepAwayFrom01", "far", 1, "Does the ball roll away from the box?", "Yes", "No", "Yes, it rolls away from the box."],
  ["prepAwayFrom02", "near", 1, "Does the ball roll away from the box?", "No", "Yes", "No, it rolls towards the box."],
  ["prepOver01", "gateIn", 1, "Does the bird fly over the gate?", "No", "Yes", "No, it flies through the gate."],
  ["prepOver02", "gateOver", 1, "Does the bird fly over the gate?", "Yes", "No", "Yes, it flies over the gate."],
  ["prepThrough01", "gateIn", 1, "Does the bird fly through the gate?", "Yes", "No", "Yes, it flies through the gate."],
  ["prepThrough02", "gateOver", 1, "Does the bird fly through the gate?", "No", "Yes", "No, it flies over the gate."],
  ["prepAcross01", "along", 1, "Does the duck swim across the river?", "No", "Yes", "No, it swims along the river."],
  ["prepAcross02", "across", 1, "Does the duck swim across the river?", "Yes", "No", "Yes, it swims across the river."],
  ["noun01", "cat", 2, "Which word fits after two?", "cats", "cat", "One cat, two cats."],
  ["noun02", "cat", 1, "Which word fits after one?", "cat", "cats", "One cat, two cats."],
  ["noun03", "dog", 3, "Which word fits after three?", "dogs", "dog", "One dog, three dogs."],
  ["noun04", "apple", 2, "Which word fits after two?", "apples", "apple", "One apple, two apples."],
  ["noun05", "book", 3, "Which word fits after three?", "books", "book", "One book, three books."],
  ["noun06", "key", 2, "Which word fits after two?", "keys", "key", "One key, two keys."],
  ["noun07", "toy", 3, "Which word fits after three?", "toys", "toy", "One toy, three toys."],
  ["noun08", "toy", 1, "Which word fits after one?", "toy", "toys", "One toy, three toys."],
  ["noun09", "bus", 2, "Which word fits after two?", "buses", "bus", "One bus, two buses."],
  ["noun10", "bus", 1, "Which word fits after one?", "bus", "buses", "One bus, two buses."],
  ["noun11", "fox", 3, "Which word fits after three?", "foxes", "foxs", "One fox, three foxes."],
  ["noun12", "box", 2, "Which word fits after two?", "boxes", "boxs", "One box, two boxes."],
  ["noun13", "box", 1, "Which word fits after one?", "box", "boxes", "One box, two boxes."],
  ["noun14", "peach", 3, "Which word fits after three?", "peaches", "peachs", "One peach, three peaches."],
  ["noun15", "dress", 2, "Which word fits after two?", "dresses", "dress", "One dress, two dresses."],
  ["noun16", "watch", 3, "Which word fits after three?", "watches", "watchs", "One watch, three watches."],
  ["noun17", "sheep", 2, "Which word fits after two?", "sheep", "sheeps", "One sheep, two sheep."],
  ["noun18", "deer", 3, "Which word fits after three?", "deer", "deers", "One deer, three deer."],
  ["noun19", "baby", 2, "Which word fits after two?", "babies", "babys", "One baby, two babies."],
  ["noun20", "baby", 1, "Which word fits after one?", "baby", "babies", "One baby, two babies."],
  ["noun21", "butterfly", 3, "Which word fits after three?", "butterflies", "butterflys", "One butterfly, three butterflies."],
  ["noun22", "leaf", 2, "Which word fits after two?", "leaves", "leaf", "One leaf, two leaves."],
  ["noun23", "leaf", 1, "Which word fits after one?", "leaf", "leaves", "One leaf, two leaves."],
  ["noun24", "wolf", 3, "Which word fits after three?", "wolves", "wolfs", "One wolf, three wolves."],
  ["noun25", "knife", 2, "Which word fits after two?", "knives", "knife", "One knife, two knives."],
  ["noun26", "mouse", 3, "Which word fits after three?", "mice", "mouse", "One mouse, three mice."],
  ["noun27", "mouse", 1, "Which word fits after one?", "mouse", "mice", "One mouse, three mice."],
  ["noun28", "goose", 2, "Which word fits after two?", "geese", "gooses", "One goose, two geese."],
  ["noun29", "foot", 3, "Which word fits after three?", "feet", "foots", "One foot, three feet."],
  ["noun30", "foot", 1, "Which word fits after one?", "foot", "feet", "One foot, three feet."],
  ["noun31", "tooth", 2, "Which word fits after two?", "teeth", "tooths", "One tooth, two teeth."],
  ["noun32", "tomato", 3, "Which word fits after three?", "tomatoes", "tomatos", "One tomato, three tomatoes."],
  ["form01", "@🧒", 2, "One child. What about two?", "children", "child", "One child, two children."],
  ["form02", "@👤", 2, "One person. What about two?", "people", "person", "One person, two people."],
  ["form03", "@👨", 2, "One man. What about two?", "men", "man", "One man, two men."],
  ["form04", "@👩", 2, "One woman. What about two?", "women", "woman", "One woman, two women."],
  ["form05", "@🐂", 2, "One ox. What about two?", "oxen", "ox", "One ox, two oxen."],
  ["form06", "@🔍", 2, "One louse. What about two?", "lice", "louse", "One louse, two lice."],
  ["form07", "@🎲", 2, "One die. What about two?", "dice", "die", "One die, two dice."],
  ["form08", "@🪙", 1, "Two British pennies. How much in total?", "pence", "penny", "Two pence."],
  ["form09", "@👕", 1, "My clothes. Is or are?", "are", "is", "My clothes are clean."],
  ["form10", "@👖", 1, "My trousers. Is or are?", "are", "is", "My trousers are long."],
  ["form11", "@👖", 1, "This pair of trousers. Is or are?", "is", "are", "This pair of trousers is long."],
  ["form12", "@🩳", 1, "My shorts. Is or are?", "are", "is", "My shorts are red."],
  ["form13", "@🩳", 1, "This pair of shorts. Is or are?", "is", "are", "This pair of shorts is red."],
  ["form14", "@👖", 1, "My jeans. Is or are?", "are", "is", "My jeans are blue."],
  ["form15", "@👖", 1, "This pair of jeans. Is or are?", "is", "are", "This pair of jeans is blue."],
  ["form16", "@👓", 1, "My glasses. Is or are?", "are", "is", "My glasses are here."],
  ["form17", "@👓", 1, "This pair of glasses. Is or are?", "is", "are", "This pair of glasses is here."],
  ["form18", "@✂️", 1, "My scissors. Is or are?", "are", "is", "My scissors are small."],
  ["form19", "@✂️", 1, "This pair of scissors. Is or are?", "is", "are", "This pair of scissors is small."],
  ["form20", "@🌙", 1, "My pyjamas. Is or are?", "are", "is", "My pyjamas are soft."],
  ["form21", "@🎧", 1, "My headphones. Is or are?", "are", "is", "My headphones are new."],
  ["form22", "@🎧", 1, "This pair of headphones. Is or are?", "is", "are", "This pair of headphones is new."],
  ["form23", "@🎒", 1, "My belongings. Is or are?", "are", "is", "My belongings are in my bag."],
  ["form24", "@🌳", 1, "My surroundings. Is or are?", "are", "is", "My surroundings are quiet."],
  ["form25", "@🐷", 1, "My savings. Is or are?", "are", "is", "My savings are in my piggy bank."],
  ["form26", "@💌", 1, "My thanks. Is or are?", "are", "is", "My thanks are heartfelt."],
  ["same01", "@🐟", 1, "One fish. Is or are?", "is", "are", "One fish is swimming."],
  ["same02", "@🐟", 2, "Two fish. Is or are?", "are", "is", "Two fish are swimming."],
  ["same03", "@🐠", 2, "Two goldfish. Is or are?", "are", "is", "Two goldfish are in the pond."],
  ["same04", "@✈️", 1, "One aircraft. Is or are?", "is", "are", "One aircraft is landing."],
  ["same05", "@🚀", 2, "Two spacecraft. Is or are?", "are", "is", "Two spacecraft are in orbit."],
  ["same06", "@🚲", 1, "One means of travel. Is or are?", "is", "are", "One means of travel is cycling."],
  ["same07", "@📚", 2, "Two book series. Is or are?", "are", "is", "Two book series are on the shelf."],
  ["same08", "@🦉", 1, "One species of owl. Is or are?", "is", "are", "One species of owl is rare."],
  ["same09", "@🚦", 2, "Two crossroads. Is or are?", "are", "is", "Two crossroads are nearby."],
  ["same10", "@🏢", 2, "Two headquarters. Is or are?", "are", "is", "Two headquarters are in London."],
  ["same11", "@🐣", 1, "One offspring. Is or are?", "is", "are", "One offspring is in the nest."],
  ["same12", "@🇨🇳", 1, "People from China are called what?", "Chinese", "Chineses", "They are Chinese."],
  ["same13", "@🇯🇵", 1, "People from Japan are called what?", "Japanese", "Japaneses", "They are Japanese."],
  ["same14", "@🪙", 2, "In China, one yuan. What about two?", "yuan", "yen", "One yuan, two yuan."]
];

// 方位图和纯色圆形固定绘制，避免系统表情更换配色或物体位置。
function drawQaPicture(svg, picture) {
  const task = svg.querySelector('#task');
  svg.querySelector('#qaPicture')?.remove();
  task.style.display = '';
  if (!picture) return;
  task.style.display = 'none';
  const group = svg.ownerDocument.createElementNS(svg.namespaceURI,'g');
  group.id = 'qaPicture';
  const shape = (tag, attrs) => {
    const node = svg.ownerDocument.createElementNS(svg.namespaceURI,tag);
    for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
    group.append(node);
  };
  const color = {red:'--red-500',green:'--green-600',blue:'--blue-500'}[picture];
  if (color) shape('circle',{r:17,fill:'var('+color+')',stroke:'none'});
  else {
    const y = {inside:0,on:7,under:-7}[picture];
    const height = picture === 'inside' ? 34 : 22;
    shape('rect',{x:-24,y:y-height/2,width:48,height,rx:3,fill:'var(--orange-100)','stroke-width':2});
    shape('circle',{cy:{inside:0,on:-12,under:12}[picture],r:7,fill:'var(--red-500)','stroke-width':1.5});
  }
  task.after(group);
}

function guardQaDeck(words, review = []) {
  const icons = new Map(words.map(([name,pic]) => [name,pic]));
  const positions = {inside:'球在盒内',on:'球在盒上',under:'球在盒下'};
  // 两组旧错题都使用“听问答”前缀。显示名称改变时保留原存档键。
  const pool = new Map(guardQaRows.map(row => {
    const [id,word,count,question] = row;
    return ['听问答 ' + id + ' · ' + count + ' × ' + word + ' · ' + question,row];
  }));
  const priority = review.filter(key => pool.has(key));
  let previous, bag = [], turn = 0;
  return () => {
    if (!bag.length) {
      bag = shuffleExerciseItems([...pool.keys()]);
      if (bag[0] === previous) bag.push(bag.shift());
    }
    const urgent = turn++ % 3 === 0 && priority.find(key => bag.includes(key) && key !== previous);
    const prompt = urgent || bag[0];
    bag.splice(bag.indexOf(prompt),1);
    if (priority.includes(prompt)) priority.splice(priority.indexOf(prompt),1);
    previous = prompt;
    const [id,word,count,speech,correctKey,other,solution] = pool.get(prompt);
    const symbols = shuffleExerciseItems([correctKey,other]);
    const picture = id.startsWith('pos') || id.startsWith('col') ? word : null;
    const prep = id.startsWith('prep') ? word : null;
    if (prep && !Object.hasOwn(guardPrepScenes,prep)) throw new Error('未知介词场景 ' + prep);
    // @ 后是独立的主题图标，不加入词义、拼写题库。
    const form = id.startsWith('form') || id.startsWith('same');
    const icon = word.startsWith('@') ? word.slice(1).repeat(count)
      : prep ? guardPrepScenes[prep] : positions[word] || word.split(' ').map(key => icons.get(key)).join('').repeat(count);
    return [{qa:true, picture, prep, id, kind:'问答', prompt, icon,
      reportPrompt:icon + ' · ' + speech,
      speech, solution, correctKey, symbols,
      // 图示只出现在题干，避免按图配对猜中答案。
      labels:symbols.slice(), describe:String,
      instruction:form ? (speech.endsWith('Is or are?') ? '选 is 或 are' : '听问题，选词形') : id.startsWith('noun') ? '看数量，选词形' : '听问题，选答案', hint:'看看正确答案',
      judge:key => key === correctKey ? 'hit' : 'retry'}];
  };
}

// 每题独立持有播放器和延时任务。旧任务取消后不能再放行下落或结算。
function createQaTurn(win, card, {duck, syncVoice, beginDrop, advance, voiceOptions, demo}) {
  const clips = new Map(guardQaAudio.map(row => [row.text,row]));
  const path = text => 'cells/starGuard/audio/qa/' + clips.get(text).id + '.mp3';
  let preload, pending, timer, timeout, suspended = false, closed = false;
  let stage = 'first', resumeStage, remaining, deadline, answerAt, pauseAt;
  let animDone = false, answered = false;
  // 演示独立于命中/撞击动画。首读与首演均结束后才放行一次。
  let dropped = false, demoDone = !demo, frame, demoTimer, demoStart, demoElapsed = 0;
  let still = false, generation = 0;
  function dropWhenReady() {
    if (stage !== 'fall' || !demoDone || suspended || closed || answered || dropped) return;
    dropped = true;
    beginDrop();
    syncVoice();
  }
  function stopDemo() {
    generation++;
    if (frame != null) win.cancelAnimationFrame(frame);
    win.clearTimeout(demoTimer);
    frame = null;
  }
  function runDemo() {
    stopDemo();
    const token = generation;
    demoStart = win.performance.now();
    const duration = still ? 1200 : 1800;
    function current() {
      return token === generation && !closed && !suspended && !answered;
    }
    function finishDemo() {
      if (!current()) return;
      stopDemo();
      demo(1);
      demoDone = true;
      dropWhenReady();
    }
    function tick() {
      if (!current()) return;
      const ms = demoElapsed + win.performance.now() - demoStart;
      if (ms >= duration) return finishDemo();
      demo(still ? 1 : Math.max(0,Math.min(1,(ms-300)/1200)));
      frame = win.requestAnimationFrame(tick);
    }
    // 浏览器可能合并或推迟帧回调，保留独立的结束定时器。
    demoTimer = win.setTimeout(finishDemo, Math.ceil(duration-demoElapsed));
    tick();
  }
  function showSteps() {
    if (!demo || answered) return;
    if (dropped) {
      stopDemo();
      demo(1);
    } else if (!still) {
      still = true;
      demoDone = false;
      demoElapsed = 0;
      runDemo();
    }
  }
  const engine = createGuardVoiceEngine(win, undefined, {
    ...voiceOptions, startTimeout:2000, path,
    take(src) {
      if (src !== path(card.solution)) return;
      const audio = preload;
      preload = null;
      return audio;
    }
  });
  const player = createSpeechPlayer(win,{engine,onState(state) {
    if (state === 'idle' || !pending) return;
    if (state === 'loading' || state === 'playing') return duck(true);
    complete(state === 'done');
  }});
  function cancel() {
    pending = null;
    win.clearTimeout(timeout);
    win.clearTimeout(timer);
    player.stop();
    duck(false);
  }
  function close() {
    closed = true;
    stopDemo();
    cancel();
    if (preload) {
      preload.removeAttribute('src');
      preload.load();
      preload = null;
    }
  }
  function play(mode) {
    stage = mode;
    const text = answered ? card.solution : card.speech;
    const job = pending = {};
    syncVoice();
    timeout = win.setTimeout(() => {
      if (pending === job) complete(false);
    }, clips.get(text).ms + 3000);
    player.play({text,lang:'en-US',rate:1});
  }
  function check() {
    syncVoice();
    if (closed || suspended || !animDone || stage !== 'done') return;
    close();
    advance();
  }
  function wait(mode, ms) {
    stage = mode;
    deadline = performance.now() + ms;
    timer = win.setTimeout(() => {
      if (closed || suspended || stage !== mode) return;
      stage = 'done';
      check();
    }, ms);
    syncVoice();
  }
  function silentAnswer() {
    wait('minimum',Math.max(0,1500 - (performance.now() - answerAt)));
  }
  function complete(ok) {
    cancel();
    if (!answered) {
      if (!ok) showSteps();
      stage = 'fall';
      dropWhenReady();
      syncVoice();
    } else if (!ok) silentAnswer();
    else if (stage === 'answer') wait('window',800);
    else { stage = 'done'; check(); }
  }
  return {
    start(sound) {
      if (demo) {
        still = !sound || win.matchMedia('(prefers-reduced-motion: reduce)').matches;
        runDemo();
      }
      if (!sound) return complete(false);
      if (win.Audio) {
        try { preload = new win.Audio(path(card.solution)); } catch { /* 播放时再加载 */ }
      }
      play('first');
    },
    get available() { return !closed && !suspended && ((stage === 'fall' && dropped) || stage === 'window'); },
    replay() {
      if (!this.available) return;
      win.clearTimeout(timer);
      if (!answered && demo && !still) {
        demoElapsed = 0;
        runDemo();
      }
      play(answered ? 'repeat-answer' : 'repeat-question');
    },
    settle(sound, alive) {
      cancel();
      answered = true;
      stopDemo();
      demo?.(1);
      answerAt = performance.now();
      if (!alive) { stage = 'done'; syncVoice(); }
      else if (sound) play('answer');
      else silentAnswer();
    },
    animationEnd() { animDone = true; check(); },
    pause() {
      suspended = true;
      pauseAt = performance.now();
      if (frame != null) {
        demoElapsed += win.performance.now() - demoStart;
        stopDemo();
        if (dropped) demo(1);
      }
      if (stage === 'minimum') remaining = deadline - pauseAt;
      resumeStage = stage;
      cancel();
      syncVoice();
    },
    resume(sound, restart) {
      suspended = false;
      if (answered) answerAt += performance.now() - pauseAt;
      if (!answered && !dropped) {
        if (!sound) showSteps();
        if (!demoDone && frame == null) runDemo();
        if (resumeStage === 'first' && sound) play('first');
        else { stage = 'fall'; dropWhenReady(); syncVoice(); }
        return;
      }
      if (!animDone) restart();
      if (resumeStage === 'window' || resumeStage === 'done') {
        stage = 'done';
        return check();
      }
      if (resumeStage === 'minimum') return wait('minimum', Math.max(0,remaining));
      if (resumeStage === 'fall' || resumeStage === 'repeat-question') {
        stage = 'fall';
        return syncVoice();
      }
      if (sound) play(resumeStage);
      else complete(false);
    },
    mute() {
      if (suspended || closed) return;
      if (pending || stage === 'window') complete(false);
      else showSteps();
      syncVoice();
    },
    close
  };
}

// 统一按可用宽度切换问答布局，避免相邻题目因句长不同发生跳动。
function layoutQaHud(guard, get, text, hits, hp) {
  const hud = guard.querySelector('.hud');
  const css = getComputedStyle(hud);
  const width = hud.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
  // 长短题共用同一布局，避免切题时计分栏反复出现和消失。
  const compact = width < 460;
  guard.classList.toggle('qa-compact',compact);
  get('life').dataset.count = '♥ ' + hp;
  get('score').hidden = compact;
  get('score').textContent = (compact ? '★ ' : '★ 击落 ') + hits;
  guard.classList.toggle('qa-narrow', width < 380);
  const label = get('round');
  label.setAttribute('aria-label',text);
  label.textContent = text;
}
