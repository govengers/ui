<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import gallery from '@/samples/chat/photographs/gallery-2-morning.webp'
import Button from '../Button/Button.vue'
import Chart from '../Chart/Chart.vue'
import Field from '../Field/Field.vue'
import Figure from '../Figure/Figure.vue'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import { formatNumber } from '../format'
import BrandPanel from './BrandPanel.vue'

const { locale } = useI18n()
const email = ref('')
const password = ref('')

const months = [['7', 'July', 212], ['8', 'August', 206], ['9', 'September', 221], ['10', 'October', 238], ['11', 'November', 259], ['12', 'December', 303]] as const
const categories = months.map(([key, label]) => ({ key, label, short: label.slice(0, 3) }))
const count = (value: number) => formatNumber(value, locale.value)
</script>

<template>
  <section>
    <h2>Beside a sign-in</h2>
    <div class="split">
      <BrandPanel name="Kranich Rösterei" line="Every order, from quote to delivery." note="Trouble signing in? The office is there from 7:30, extension 12." />
      <form class="form" @submit.prevent>
        <h3>Sign in</h3>
        <Field label="E-mail"><Input v-model="email" type="email" name="email" autocomplete="username" /></Field>
        <Field label="Password"><Input v-model="password" type="password" name="password" autocomplete="current-password" /></Field>
        <Button type="submit" variant="primary" data-action="login">Sign in</Button>
      </form>
    </div>
  </section>
  <section>
    <h2>With a logo and a picture of its own</h2>
    <div class="pictured">
      <BrandPanel :image="gallery" line="Showcases that arrive before the exhibits do.">
        <template #logo><span class="logo"><Icon name="layers" size="lg" />Osterloh Vitrinenbau</span></template>
      </BrandPanel>
      <BrandPanel shape="band" :image="gallery" name="Gallery 2" line="The six showcases stand." note="Opening on 14 January at 18:00" />
    </div>
  </section>
  <section>
    <h2>As a strip over the form on a phone</h2>
    <div class="phone">
      <BrandPanel shape="band" name="Kranich Rösterei" line="Orders and roasts" />
      <form class="form" @submit.prevent>
        <h3>Sign in</h3>
        <Field label="E-mail"><Input v-model="email" type="email" name="email" autocomplete="username" /></Field>
        <Button type="submit" variant="primary" data-action="login">Go on</Button>
      </form>
    </div>
  </section>
  <section>
    <h2>As the ground of the figure that leads</h2>
    <div class="lead">
      <BrandPanel plain>
        <Figure size="lg" label="Orders in December" :value="303" :compare="{ value: 259, label: 'in November' }" />
        <Chart class="chart" ground="chrome" type="bar" size="sm" values whole :format="count" label="Orders per month" by="Month" highlight="12" :categories="categories" :series="[{ key: 'orders', label: 'Orders', values: months.map(([, , orders]) => orders) }]" />
      </BrandPanel>
    </div>
  </section>
  <section>
    <h2>Small, wide, with a long sentence</h2>
    <div class="odd">
      <div class="tile"><BrandPanel name="Kranich" line="Roasts of the week" /></div>
      <div class="tile"><BrandPanel line="Alles, was zwischen Bestellung, Röstung, Verpackung und Auslieferung passiert, an einem Ort." note="Version 4.12" /></div>
      <div class="wide"><BrandPanel shape="band" name="Kranich Rösterei" line="Closed from 24&nbsp;December to 2&nbsp;January." note="Orders placed until noon on 23 December leave on the same day." /></div>
    </div>
  </section>
</template>

<style scoped>
.split, .pictured > *, .phone, .lead, .tile, .wide { overflow: hidden; border-radius: var(--ui-radius-card); }
.split, .phone { border: var(--ui-border-width) solid var(--ui-border); background: var(--ui-surface); }
.split { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr)); min-height: 30rem; }
.split > :first-child { min-height: 22rem; }
.form { display: grid; align-content: center; gap: var(--ui-space-4); padding: var(--ui-space-6) clamp(var(--ui-space-4), 8%, var(--ui-space-12)); }
h3 { font-size: var(--ui-text-xl); }
.pictured { display: grid; gap: var(--ui-grid-gap); }
.pictured > :first-child { max-width: 40rem; height: 30rem; }
.logo { display: inline-flex; align-items: center; gap: var(--ui-space-2); }
.phone { max-width: 22rem; }
.lead { max-width: 44rem; }
.chart { margin-block-start: var(--ui-space-6); }
.odd { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); gap: var(--ui-grid-gap); }
.tile { height: 20rem; }
.wide { grid-column: 1 / -1; }
</style>
