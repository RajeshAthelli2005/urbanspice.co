export type MenuCategory =
  | 'Veg Rollz'
  | 'Non Veg Rollz'
  | 'Veg Momo'
  | 'Non Veg Momo'
  | 'Veg Sandwich'
  | 'Non Veg Sandwich'
  | 'French Fries'
  | 'Potato Twisters'
  | 'Extras'

export type MenuItem = {
  id: string
  name: string
  price: number
  category: MenuCategory
  veg: boolean
  mustTry?: boolean
  description: string
  image: string
}

const image = (query: string) =>
  `https://images.unsplash.com/${query}?auto=format&fit=crop&w=900&q=82`

export const menuItems: MenuItem[] = [
  { id:'veg-roll', name:'Veg Roll', price:89, category:'Veg Rollz', veg:true, description:'A crisp, flavour-packed roll with fresh vegetables.', image:image('photo-1626700051175-6818013e1d4f') },
  { id:'veg-cheese-roll', name:'Veg Cheese Roll', price:89, category:'Veg Rollz', veg:true, description:'Vegetable filling finished with creamy cheese.', image:image('photo-1626700051175-6818013e1d4f') },
  { id:'plain-cheese-roll', name:'Plain Cheese Roll', price:89, category:'Veg Rollz', veg:true, description:'Classic cheese-filled roll with bold seasoning.', image:image('photo-1626700051175-6818013e1d4f') },
  { id:'veg-manchurian-roll', name:'Veg Manchurian Roll', price:99, category:'Veg Rollz', veg:true, description:'Manchurian-style vegetables rolled for a punchy bite.', image:image('photo-1626700051175-6818013e1d4f') },
  { id:'paneer-tikka-roll', name:'Paneer Tikka Roll', price:99, category:'Veg Rollz', veg:true, mustTry:true, description:'Spiced paneer tikka wrapped in a warm roll.', image:image('photo-1626700051175-6818013e1d4f') },
  { id:'tangy-paneer-roll', name:'Tangy Paneer Roll', price:99, category:'Veg Rollz', veg:true, description:'Paneer with a bright, tangy house-style flavour.', image:image('photo-1626700051175-6818013e1d4f') },
  { id:'harabhara-kabab-roll', name:'Harabhara Kabab Roll', price:109, category:'Veg Rollz', veg:true, description:'Green kabab, herbs and fresh vegetables in every roll.', image:image('photo-1626700051175-6818013e1d4f') },
  { id:'lebanese-falafel-roll', name:'Lebanese Falafel Roll', price:109, category:'Veg Rollz', veg:true, mustTry:true, description:'Crispy falafel-inspired filling with Mediterranean notes.', image:image('photo-1626700051175-6818013e1d4f') },
  { id:'egg-roll', name:'Egg Roll', price:99, category:'Non Veg Rollz', veg:false, description:'A satisfying egg roll with fresh vegetables.', image:image('photo-1626776876729-bab4369a5a5a') },
  { id:'double-egg-roll', name:'Double Egg Roll', price:109, category:'Non Veg Rollz', veg:false, description:'Double egg goodness in a crisp, warm wrap.', image:image('photo-1626776876729-bab4369a5a5a') },
  { id:'chicken-tikka-roll', name:'Chicken Tikka Roll', price:109, category:'Non Veg Rollz', veg:false, mustTry:true, description:'Smoky chicken tikka wrapped with fresh toppings.', image:image('photo-1626776876729-bab4369a5a5a') },
  { id:'chettinad-chicken-roll', name:'Chettinad Chicken Roll', price:109, category:'Non Veg Rollz', veg:false, mustTry:true, description:'Chicken with aromatic Chettinad-style spices.', image:image('photo-1626776876729-bab4369a5a5a') },
  { id:'hyderabadi-chicken-roll', name:'Hyderabadi Chicken Roll', price:109, category:'Non Veg Rollz', veg:false, description:'Bold local flavour inspired by Hyderabad.', image:image('photo-1626776876729-bab4369a5a5a') },
  { id:'chilli-chicken-roll', name:'Chilli Chicken Roll', price:109, category:'Non Veg Rollz', veg:false, description:'Spicy chilli chicken in a crisp roll.', image:image('photo-1626776876729-bab4369a5a5a') },
  { id:'crispy-chicken-roll', name:'Crispy Chicken Roll', price:119, category:'Non Veg Rollz', veg:false, description:'Crunchy chicken with sauces and fresh garnishes.', image:image('photo-1626776876729-bab4369a5a5a') },
  { id:'chicken-seekh-kebab-roll', name:'Chicken Seekh Kebab Roll', price:119, category:'Non Veg Rollz', veg:false, mustTry:true, description:'Juicy seekh kebab rolled with vibrant accompaniments.', image:image('photo-1626776876729-bab4369a5a5a') },
  { id:'corn-fried-momo', name:'Corn Fried Momo', price:129, category:'Veg Momo', veg:true, description:'Crispy fried momos filled with sweet corn.', image:image('photo-1496116218417-1a781b1c416c') },
  { id:'veg-schezwan-fried-momo', name:'Veg Schezwan Fried Momo', price:129, category:'Veg Momo', veg:true, mustTry:true, description:'Crunchy vegetable momos tossed in Schezwan flavour.', image:image('photo-1496116218417-1a781b1c416c') },
  { id:'paneer-tikka-fried-momo', name:'Paneer Tikka Fried Momo', price:129, category:'Veg Momo', veg:true, mustTry:true, description:'Paneer tikka filling with a crisp fried finish.', image:image('photo-1496116218417-1a781b1c416c') },
  { id:'mushroom-fried-momo', name:'Mushroom Fried Momo', price:129, category:'Veg Momo', veg:true, description:'Savory mushroom filling in a crunchy shell.', image:image('photo-1496116218417-1a781b1c416c') },
  { id:'pizza-fried-momo', name:'Pizza Fried Momo', price:139, category:'Veg Momo', veg:true, description:'A fusion momo with cheesy pizza-style flavour.', image:image('photo-1496116218417-1a781b1c416c') },
  { id:'mix-veg-kurkure-fried-momo', name:'Mix Veg Kurkure Fried Momo', price:149, category:'Veg Momo', veg:true, description:'Mixed vegetable momos with an extra-crunchy coating.', image:image('photo-1496116218417-1a781b1c416c') },
  { id:'butter-chicken-fried-momo', name:'Butter Chicken Fried Momo', price:129, category:'Non Veg Momo', veg:false, mustTry:true, description:'Creamy butter chicken flavour in a crispy momo.', image:image('photo-1496116218417-1a781b1c416c') },
  { id:'chicken-cheese-fried-momo', name:'Chicken Cheese Fried Momo', price:129, category:'Non Veg Momo', veg:false, mustTry:true, description:'Chicken and cheese in a golden fried shell.', image:image('photo-1496116218417-1a781b1c416c') },
  { id:'chicken-schezwan-fried-momo', name:'Chicken Schezwan Fried Momo', price:129, category:'Non Veg Momo', veg:false, mustTry:true, description:'Chicken momos tossed with a spicy Schezwan kick.', image:image('photo-1496116218417-1a781b1c416c') },
  { id:'chicken-barbeque-fried-momo', name:'Chicken Barbeque Fried Momo', price:139, category:'Non Veg Momo', veg:false, description:'Smoky barbeque chicken wrapped in a crispy momo.', image:image('photo-1496116218417-1a781b1c416c') },
  { id:'chicken-peri-peri-fried-momo', name:'Chicken Peri Peri Fried Momo', price:139, category:'Non Veg Momo', veg:false, description:'Chicken momos with lively peri peri seasoning.', image:image('photo-1496116218417-1a781b1c416c') },
  { id:'chicken-kurkure-fried-momo', name:'Chicken Kurkure Fried Momo', price:149, category:'Non Veg Momo', veg:false, description:'Chicken momos coated for maximum crunch.', image:image('photo-1496116218417-1a781b1c416c') },
  { id:'veg-grill-sandwich', name:'Veg Grill Sandwich', price:99, category:'Veg Sandwich', veg:true, description:'Grilled vegetables and sauces in toasted bread.', image:image('photo-1528735602780-2552fd46c7af') },
  { id:'veg-cheese-grill-sandwich', name:'Veg Cheese Grill Sandwich', price:99, category:'Veg Sandwich', veg:true, description:'A warm grilled sandwich packed with vegetables and cheese.', image:image('photo-1528735602780-2552fd46c7af') },
  { id:'veg-manchurian-grill-sandwich', name:'Veg Manchurian Grill Sandwich', price:99, category:'Veg Sandwich', veg:true, description:'Manchurian-style vegetable filling in grilled bread.', image:image('photo-1528735602780-2552fd46c7af') },
  { id:'paneer-tikka-grill-sandwich', name:'Paneer Tikka Grill Sandwich', price:109, category:'Veg Sandwich', veg:true, description:'Spiced paneer tikka pressed between toasted bread.', image:image('photo-1528735602780-2552fd46c7af') },
  { id:'tangy-paneer-grill-sandwich', name:'Tangy Paneer Grill Sandwich', price:109, category:'Veg Sandwich', veg:true, description:'Tangy paneer filling with crisp toasted edges.', image:image('photo-1528735602780-2552fd46c7af') },
  { id:'veg-club-grill-sandwich', name:'Veg Club Grill Sandwich', price:119, category:'Veg Sandwich', veg:true, description:'A hearty club-style vegetarian grilled sandwich.', image:image('photo-1528735602780-2552fd46c7af') },
  { id:'egg-grill-sandwich', name:'Egg Grill Sandwich', price:99, category:'Non Veg Sandwich', veg:false, description:'Grilled egg sandwich with savoury seasoning.', image:image('photo-1528735602780-2552fd46c7af') },
  { id:'chicken-tikka-sandwich', name:'Chicken Tikka Sandwich', price:109, category:'Non Veg Sandwich', veg:false, description:'Tender chicken tikka in crisp grilled bread.', image:image('photo-1528735602780-2552fd46c7af') },
  { id:'chettinad-chicken-sandwich', name:'Chettinad Chicken Sandwich', price:109, category:'Non Veg Sandwich', veg:false, description:'Aromatic Chettinad chicken in a toasted sandwich.', image:image('photo-1528735602780-2552fd46c7af') },
  { id:'kadai-chicken-sandwich', name:'Kadai Chicken Sandwich', price:109, category:'Non Veg Sandwich', veg:false, description:'Kadai-spiced chicken with grilled bread.', image:image('photo-1528735602780-2552fd46c7af') },
  { id:'hyderabadi-chicken-sandwich', name:'Hyderabadi Chicken Sandwich', price:109, category:'Non Veg Sandwich', veg:false, description:'Bold Hyderabad-inspired chicken filling.', image:image('photo-1528735602780-2552fd46c7af') },
  { id:'chicken-club-sandwich', name:'Chicken Club Sandwich', price:119, category:'Non Veg Sandwich', veg:false, description:'A generous club sandwich with chicken filling.', image:image('photo-1528735602780-2552fd46c7af') },
  { id:'classic-salted-fries', name:'Classic Salted French Fries', price:89, category:'French Fries', veg:true, description:'Golden crisp fries with classic salt.', image:image('photo-1573080496219-bb080dd4f877') },
  { id:'peri-peri-fries', name:'Peri Peri French Fries', price:99, category:'French Fries', veg:true, description:'Crispy fries tossed in lively peri peri seasoning.', image:image('photo-1573080496219-bb080dd4f877') },
  { id:'peri-peri-cheesy-fries', name:'Peri Peri Cheesy French Fries', price:119, category:'French Fries', veg:true, mustTry:true, description:'Peri peri fries finished with creamy cheese.', image:image('photo-1573080496219-bb080dd4f877') },
  { id:'classic-salted-twister', name:'Classic Salted Twister', price:99, category:'Potato Twisters', veg:true, description:'Crisp spiral potato with classic seasoning.', image:image('photo-1630384060421-cb20d0e0649d') },
  { id:'peri-peri-twister', name:'Peri Peri Twister', price:109, category:'Potato Twisters', veg:true, description:'A crunchy potato twister with peri peri spice.', image:image('photo-1630384060421-cb20d0e0649d') },
  { id:'cheesy-peri-peri-twister', name:'Cheesy Peri Peri Twister', price:119, category:'Potato Twisters', veg:true, mustTry:true, description:'Spiral potato twister topped with peri peri and cheese.', image:image('photo-1630384060421-cb20d0e0649d') },
  { id:'extra-cheese', name:'Extra Cheese', price:20, category:'Extras', veg:true, description:'An extra helping of cheese.', image:image('photo-1486297678162-eb2a19b0a32d') },
  { id:'extra-egg', name:'Extra Egg', price:20, category:'Extras', veg:false, description:'Add an extra egg to your order.', image:image('photo-1505253758473-96b7015fcd40') },
]

export const categories: ('All' | MenuCategory)[] = [
  'All','Veg Rollz','Non Veg Rollz','Veg Momo','Non Veg Momo','Veg Sandwich','Non Veg Sandwich','French Fries','Potato Twisters','Extras'
]
