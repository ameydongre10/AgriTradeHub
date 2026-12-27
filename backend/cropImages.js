const RICE_IMAGE = 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&h=300&fit=crop';

const CATEGORY_DEFAULT_IMAGES = {
  grains: 'images/crops/wheat.jpg',
  fruits: 'images/crops/apple.jpg',
  vegetables: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&h=300&fit=crop',
  oils: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&h=300&fit=crop',
  spices: 'https://images.unsplash.com/photo-1615485500834-bc10199bc727?w=400&h=300&fit=crop',
  dairy: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&h=300&fit=crop',
  others: 'images/crops/pulses.jpg'
};

const CROP_KEYWORD_IMAGES = [
  { keywords: ['wheat', 'gehu', 'atta', 'dalia'], image: 'images/crops/wheat.jpg' },
  { keywords: ['rice', 'paddy', 'basmati', 'chawal'], image: RICE_IMAGE },
  { keywords: ['maize', 'corn', 'makka', 'bhutta'], image: 'images/crops/maize.jpg' },
  { keywords: ['potato', 'aloo', 'batata'], image: 'images/crops/potato.jpg' },
  { keywords: ['apple', 'seb'], image: 'images/crops/apple.jpg' },
  { keywords: ['dal', 'lentil', 'pulse', 'chana', 'moong', 'toor', 'arhar', 'urad', 'gram', 'rajma'], image: 'images/crops/pulses.jpg' },
  { keywords: ['mango', 'alphonso', 'aam'], image: 'https://images.unsplash.com/photo-1553279768-865429fa0078?w=400&h=300&fit=crop' },
  { keywords: ['tomato', 'tamatar'], image: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=400&h=300&fit=crop' },
  { keywords: ['mustard', 'oil', 'tel'], image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&h=300&fit=crop' },
  { keywords: ['turmeric', 'haldi', 'spice', 'masala'], image: 'https://images.unsplash.com/photo-1615485500834-bc10199bc727?w=400&h=300&fit=crop' },
  { keywords: ['milk', 'doodh', 'dairy', 'ghee', 'paneer'], image: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&h=300&fit=crop' },
  { keywords: ['honey', 'shahad'], image: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=400&h=300&fit=crop' }
];

function isRiceName(name = '') {
  const lower = String(name).toLowerCase();
  return ['rice', 'paddy', 'basmati', 'chawal'].some(k => lower.includes(k));
}

function resolveProductImage(name = '', category = 'others') {
  const lower = String(name).toLowerCase();
  for (const entry of CROP_KEYWORD_IMAGES) {
    if (entry.keywords.some(kw => lower.includes(kw))) {
      return entry.image;
    }
  }
  return CATEGORY_DEFAULT_IMAGES[category] || CATEGORY_DEFAULT_IMAGES.others;
}

module.exports = {
  RICE_IMAGE,
  CATEGORY_DEFAULT_IMAGES,
  isRiceName,
  resolveProductImage
};
