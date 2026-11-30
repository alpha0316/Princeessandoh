export type ComponentEntry = {
  id: string
  title: string
  project: string
  /** Static preview until the live, interactive version is wired in. */
  image: string
  /** Scenic card artwork supplied in public/bgs. Together these form the
   * pool that backgrounds.ts shuffles across the cards on each page load. */
  background: string
  /** Render a live simulated interaction instead of a static screen image. */
  kind?: 'shift-clock' | 'shift-calendar' | 'rider-home' | 'gas-level' | 'clip'
  /** For kind 'clip': file name in public/videos (needs <clip>.mp4 and <clip>-poster.webp). */
  clip?: string
  width: number
  height: number
}

export const componentEntries: ComponentEntry[] = [
  {
    id: 'gas-level',
    title: 'LPG Volume & Behavior',
    project: 'Gas Level',
    image: '',
    background: '/bgs/bg 4.webp',
    kind: 'gas-level',
    width: 1170,
    height: 1411,
  },
  {
    id: 'shift-clock-out',
    title: 'Shift Clock Out',
    project: 'Shifts App',
    image: '',
    background: '/bgs/bg1.webp',
    kind: 'shift-clock',
    width: 1170,
    height: 1411,
  },
  {
    id: 'shift-calendar',
    title: 'Shift Calendar',
    project: 'Shifts App',
    image: '',
    background: '/bgs/bg 2.webp',
    kind: 'shift-calendar',
    width: 1170,
    height: 1411,
  },
  {
    id: 'gasapp-order-modal',
    title: 'Order & Schedule Modal',
    project: 'Gas App',
    image: '',
    background: '/bgs/bg 3.webp',
    kind: 'clip',
    clip: 'gas-app-modal',
    width: 1170,
    height: 1411,
  },
  {
    id: 'gasapp-delivery-tracking',
    title: 'Delivery Tracking',
    project: 'Gas App',
    image: '',
    background: '/bgs/bg 4.webp',
    kind: 'clip',
    clip: 'gas-app-tracking',
    width: 1170,
    height: 1411,
  },
  {
    id: 'gasapp-rider-home',
    title: 'Rider Home',
    project: 'Gas App',
    image: '',
    background: '/bgs/bg 5.webp',
    kind: 'rider-home',
    width: 1170,
    height: 1411,
  },
  {
    id: 'gears-product-catalog',
    title: 'Product Catalog',
    project: 'GEARS',
    image: '',
    background: '/bgs/image 782958.webp',
    kind: 'clip',
    clip: 'gears-business',
    width: 1170,
    height: 1411,
  },
  {
    id: 'giftpal-add-to-gift-box',
    title: 'Add To Gift Box',
    project: 'GiftPal',
    image: '',
    background: '/bgs/bg 2.webp',
    kind: 'clip',
    clip: 'add-to-gift-box',
    width: 1170,
    height: 1411,
  },
  {
    id: 'giftpal-open-gift',
    title: 'Open Gift',
    project: 'GiftPal',
    image: '',
    background: '/bgs/bg1.webp',
    kind: 'clip',
    clip: 'open-gift',
    width: 1170,
    height: 1411,
  },
]
