export const models = [
  {
    id: 'base-conica', name: 'Con base · cónica',
    variants: [
      { id: 'conica-atom', name: 'Atom', size: '20 cm de alto', price: 34990 },
      { id: 'conica-mini', name: 'Mini', size: '30 cm de alto', price: 39990 }
    ]
  },
  {
    id: 'base-cilindrica', name: 'Con base · cilíndrica',
    variants: [
      { id: 'base-mignon', name: 'Mignon', size: '35 cm de alto', price: 44990 },
      { id: 'base-petit', name: 'Petit', size: '45 cm de alto', price: 55990 },
      { id: 'base-moyen', name: 'Moyen', size: '60 cm de alto', price: 66990 },
      { id: 'base-grand', name: 'Grand', size: '75 cm de alto', price: 77990 }
    ]
  },
  {
    id: 'pie', name: 'De pie · Verticale',
    variants: [
      { id: 'verticale-120', name: 'Verticale 120', size: '120 cm de alto', price: 134990 },
      { id: 'verticale-140', name: 'Verticale 140', size: '140 cm de alto', price: 159990 },
      { id: 'verticale-160', name: 'Verticale 160', size: '160 cm de alto', price: 174990 }
    ]
  },
  {
    id: 'techo', name: 'De techo · cilíndrica',
    variants: [
      { id: 'techo-petit', name: 'Petit', size: 'Ø 30 × hasta 20 cm de alto', price: 39990 },
      { id: 'techo-moyen', name: 'Moyen', size: 'Ø 40 × hasta 25 cm de alto', price: 49990 },
      { id: 'techo-vaste', name: 'Vaste', size: 'Ø 50 × hasta 25 cm de alto', price: 59990 },
      { id: 'techo-colossal', name: 'Colossal', size: 'Ø 60 × hasta 30 cm de alto', price: 69990 }
    ]
  }
] as const;

export const variants = models.flatMap(model =>
  [...model.variants].map(variant => ({ ...variant, modelId: model.id, modelName: model.name }))
);

export const formatClp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' });
