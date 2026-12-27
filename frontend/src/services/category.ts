import type { Article } from '../types';

/** Kategoria artykułu i kolor okładki zastępczej, gdy artykuł nie ma zdjęcia. */
export const getCategoryAndGradient = (art: Pick<Article, 'category'>) => {
  const category = art.category || 'SPORT';
  const gradients: Record<string, string> = {
    'SPORT': 'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)',
    'POLITYKA': 'linear-gradient(135deg, #a1c4fd 0%, #c2e9fb 100%)',
    'KULTURA': 'linear-gradient(135deg, #f6d365 0%, #fda085 100%)',
    'BIZNES': 'linear-gradient(135deg, #84fab0 0%, #8fd3f4 100%)',
    'TECHNOLOGIE': 'linear-gradient(135deg, #a6c0fe 0%, #f1a7f1 100%)',
    'ROZRYWKA': 'linear-gradient(135deg, #cfd9df 0%, #e2ebf0 100%)',
    'INNE': 'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)'
  };
  return {
    category,
    gradient: gradients[category] || gradients['SPORT']
  };
};
