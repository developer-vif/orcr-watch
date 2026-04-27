export const CAR_BRANDS = [
  // Japanese
  "Toyota","Honda","Mitsubishi","Suzuki","Isuzu","Nissan","Mazda","Subaru","Lexus","Daihatsu","Datsun",
  // Korean
  "Hyundai","Kia","Genesis",
  // American
  "Ford","Chevrolet","Jeep","RAM","Dodge","Chrysler","Cadillac","Lincoln",
  // European
  "BMW","Mercedes-Benz","Mercedes","Audi","Volkswagen","Volvo","Peugeot",
  "Renault","Citroën","Citroen","Fiat","Alfa Romeo","Maserati","Ferrari",
  "Lamborghini","Porsche","Land Rover","Jaguar","MINI","DS",
  // Chinese
  "Geely","MG","Chery","BAIC","Changan","Maxus","Dongfeng","GAC","Haval",
  "Great Wall","Jetour","Omoda","Jaecoo","SWM","Lynk","Wuling","SGMW",
  "Baojun","Tank","WEY","Trumpchi","Deepal","Voyah","Avatr","SERES","Aito",
  // EVs — Chinese
  "BYD","NIO","Xpeng","XPENG","NETA","Leapmotor","AION","ORA","Zeekr",
  // EVs — Other
  "Tesla","VinFast",
  // Southeast/South Asian
  "Proton","Perodua","Tata","Mahindra",
  // Trucks & commercial
  "Foton","JAC","Hino","Fuso","UD Trucks","Sinotruk","Shacman","FAW",
  "King Long","Yutong","Zhongtong","Scania","Volvo Trucks","MAN",
];

export const MOTO_BRANDS = [
  // Japanese
  "Yamaha","Kawasaki","Honda","Suzuki",
  // European
  "Ducati","KTM","Triumph","Vespa","Piaggio","Aprilia","Benelli",
  "BMW Motorrad","Royal Enfield","Harley-Davidson","Harley Davidson",
  // Chinese/Taiwanese
  "CFMOTO","Kymco","SYM","Lifan","Loncin","Zongshen","Motorstar","Rusi",
  // Indian
  "TVS","Hero","Bajaj",
];

export const ALL_BRANDS_REGEX = [...CAR_BRANDS, ...MOTO_BRANDS].join("|");
