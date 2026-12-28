<script setup lang="ts">
import { nextTick, reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import gallery from '@/samples/chat/photographs/gallery-2-morning.webp'
import Button from '../Button/Button.vue'
import Chart from '../Chart/Chart.vue'
import Field from '../Field/Field.vue'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import { formatNumber } from '../format'
import BrandPanel from './BrandPanel.vue'

const { locale } = useI18n()
const help = 'Trouble signing in? The office is there from 7:30, extension\u00a012.'
/** Its form signs in whoever writes an address and a password, and says so. */
const signIns = reactive(['wide', 'phone'].map(width => ({ width, email: '', password: '', sent: false, who: '' })))
type SignIn = (typeof signIns)[number]
async function change(form: SignIn, to: Partial<SignIn>, event: Event) {
  const screen = (event.target as HTMLElement).closest('.screen')
  Object.assign(form, to)
  await nextTick()
  screen?.querySelector<HTMLElement>(form.who ? 'button' : `input[name="${form.sent && form.email.trim() ? 'password' : 'email'}"]`)?.focus()
}
const signIn = (form: SignIn, event: Event) => change(form, { sent: true, who: form.password ? form.email.trim() : '' }, event)

const months = [['7', 'July', 212], ['8', 'August', 206], ['9', 'September', 221], ['10', 'October', 238], ['11', 'November', 259], ['12', 'December', 303]] as const
const categories = months.map(([key, label]) => ({ key, label, short: label.slice(0, 3) }))
const count = (value: number) => formatNumber(value, locale.value)
</script>

<template>
  <section>
    <h2>Beside a sign-in, over it on a phone</h2>
    <div class="widths">
      <div v-for="form in signIns" :key="form.width" class="screen" :data-width="form.width">
        <div class="split">
          <BrandPanel class="over" shape="band" name="Kranich Rösterei" line="Orders, roasts and deliveries" />
          <BrandPanel class="beside" name="Kranich Rösterei" line="Orders, roasts and deliveries" :note="help" />
          <form v-if="!form.who" class="form" novalidate @submit.prevent="signIn(form, $event)">
            <h3>Sign in</h3>
            <Field label="E-mail" :error="form.sent && !form.email.trim() ? 'Write your address, for example mara@kranich.example.' : undefined"><Input v-model="form.email" type="email" name="email" autocomplete="username" /></Field>
            <Field label="Password" :error="form.sent && !form.password ? 'Write your password. Here any will do.' : undefined"><Input v-model="form.password" type="password" name="password" autocomplete="current-password" /></Field>
            <Button type="submit" variant="primary" data-action="login">Sign in</Button>
            <p class="help">{{ help }}</p>
          </form>
          <div v-else class="form" role="status">
            <h3>Signed in</h3>
            <p>As {{ form.who }}. Your application goes on to its first page here.</p>
            <Button data-action="logout" @click="change(form, { who: '', password: '', sent: false }, $event)">Sign out</Button>
          </div>
        </div>
      </div>
    </div>
  </section>
  <section>
    <h2>With a logo and a picture of its own</h2>
    <div class="pictured">
      <BrandPanel :image="gallery" image-at="50% 60%" line="Orders, drawings and assembly dates">
        <template #logo><span class="logo"><Icon name="layers" size="lg" />Osterloh Vitrinenbau</span></template>
      </BrandPanel>
      <BrandPanel shape="band" :image="gallery" image-at="50% 45%" name="Gallery 2" line="The six showcases stand." note="Opening on 14 January at 18:00" />
    </div>
  </section>
  <section>
    <h2>As the ground of the figure that leads</h2>
    <div class="lead">
      <BrandPanel plain>
        <Chart ground="chrome" type="bar" size="figure" height="8rem" whole :rest="{ value: '303', label: 'Orders in December, 44 more than in November' }" :format="count" label="Orders per month" by="Month" highlight="12" :categories="categories" :series="[{ key: 'orders', label: 'Orders', values: months.map(([, , orders]) => orders) }]" />
      </BrandPanel>
    </div>
  </section>
  <section>
    <h2>A notice, a small one, a long name, a long notice</h2>
    <div class="odd">
      <div class="wide"><BrandPanel shape="band" line="Closed from 24&nbsp;December to 2&nbsp;January" note="Orders placed until noon on 23&nbsp;December leave on the same day." /></div>
      <div class="tile"><BrandPanel name="Kranich" line="Roasts of the week" /></div>
      <div class="tile" lang="de"><BrandPanel name="Lebensmittelgroßhandelsgesellschaft Obermayr" line="Lieferungen" /></div>
      <div class="tile" lang="de"><BrandPanel line="Am 24. Dezember schließt das Lager um 12&nbsp;Uhr. Was danach bestellt wird, geht am 4.&nbsp;Januar hinaus." note="Fragen beantwortet Mara Lindner, Durchwahl 14." /></div>
    </div>
  </section>
</template>

<style scoped>
.screen, .pictured > *, .lead, .tile, .wide { overflow: hidden; border-radius: var(--ui-radius-card); }
/* The same markup in two widths: the room it has decides whether the brand stands beside the form or over it. */
.widths { display: grid; gap: var(--ui-grid-gap); }
.screen { container-type: inline-size; border: var(--ui-border-width) solid var(--ui-border); background: var(--ui-surface); }
.screen[data-width="phone"] { max-width: 24rem; }
.beside { display: none; }
@media (max-width: 56rem) { .screen[data-width="phone"] { display: none; } }
.form { display: grid; align-content: center; gap: var(--ui-space-4); padding: var(--ui-space-6) var(--ui-space-5); }
div.form { justify-items: start; }
.help { color: var(--ui-muted); font-size: var(--ui-text-sm); }
@container (min-width: 56rem) {
  .split { display: grid; grid-template-columns: var(--ui-sign-in-columns); min-height: 30rem; }
  .over { display: none; }
  .beside { display: grid; }
  .form { padding-inline: 8%; }
  .help { display: none; }
}
h3 { font-size: var(--ui-text-xl); }
.pictured { display: grid; gap: var(--ui-grid-gap); }
.pictured > :first-child { max-width: 40rem; height: 30rem; }
.logo { display: inline-flex; align-items: center; gap: var(--ui-space-2); }
.lead { max-width: 44rem; }
.odd { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr)); gap: var(--ui-grid-gap); }
.tile { height: 20rem; }
.wide { grid-column: 1 / -1; }
</style>
