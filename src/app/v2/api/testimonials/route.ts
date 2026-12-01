import {getList} from '@/lib/localBulk119PublicReads';
export const runtime='nodejs';
export function GET(){return getList('testimonials');}

import {testimonialCreate} from '@/lib/localBulk177TestimonialsFiles';
export {testimonialCreate as POST};
