<script setup lang="ts">
// Velbrink's monthly log: a line for each day with the lowest and highest value of every room, as the
// recorder prints it. A day that was late is set bold.
import { printShortDay, printTenths } from '../papers/print'
import type { LogSheet } from '../papers/types'
import Letterhead from './Letterhead.vue'
import Signature from './Signature.vue'

defineProps<{ sheet: LogSheet }>()
</script>

<template>
  <Letterhead from="velbrink" />
  <div class="body">
    <h2 data-block="title">Temperature log {{ sheet.site }} {{ sheet.month }}</h2>
    <table>
      <thead>
        <tr><th rowspan="2" class="day">Day</th><th v-for="room of sheet.rooms" :key="room.name" colspan="2" class="room">{{ room.name }}, target {{ room.target }}</th></tr>
        <tr><template v-for="room of sheet.rooms" :key="room.name"><th class="num first">lowest</th><th class="num">highest</th></template></tr>
      </thead>
      <tbody>
        <tr v-for="day of sheet.days" :key="day.id" :data-block="day.id" :class="{ late: day.late }">
          <td class="day">{{ day.day }}</td><template v-for="([low, high], index) of day.values" :key="index"><td class="num first">{{ printTenths(low) }}</td><td class="num">{{ printTenths(high) }}</td></template>
        </tr>
      </tbody>
    </table>
    <p v-for="text of sheet.remarks" :key="text.id" class="remark" :data-block="text.id">{{ text.text }}</p>
    <div class="sign"><Signature :name="sheet.signedBy" /><p data-block="signed">{{ sheet.signedBy }}, {{ printShortDay(sheet.signedOn) }}</p></div>
  </div>
</template>

<style scoped>
h2 { font-size: calc(15 * var(--pt)); margin-block-end: calc(4 * var(--mm)); }
table { font-size: calc(8 * var(--pt)); line-height: 1.25; }
td, th { padding: calc(.72 * var(--mm)) calc(4 * var(--mm)) calc(.72 * var(--mm)) 0; }
.day { inline-size: calc(14 * var(--mm)); text-align: end; }
.first { padding-inline-start: calc(8 * var(--mm)); }
thead th { font-size: calc(7.6 * var(--pt)); color: var(--sheet-ink); vertical-align: bottom; }
.room { text-align: end; border-block-end: calc(.5 * var(--pt)) solid var(--ui-paper-line); }
thead tr:last-child th { border-block-end: calc(.8 * var(--pt)) solid var(--sheet-ink); }
thead tr:first-child .day { border-block-end: calc(.8 * var(--pt)) solid var(--sheet-ink); }
tbody tr:nth-child(5n) td { border-block-end: calc(.4 * var(--pt)) solid var(--ui-paper-line); }
.late td { font-weight: 700; }
.remark { margin-block-start: calc(4 * var(--mm)); font-size: calc(9 * var(--pt)); }
.sign { margin-block-start: calc(3 * var(--mm)); font-size: calc(8 * var(--pt)); }
</style>
