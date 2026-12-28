<script setup lang="ts">
// ShellAccount: who is signed in, and what belongs to the person rather than to the page: theme,
// language, sign out. A row at the foot of the column; where only the picture has room, the picture.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../Avatar/Avatar.vue'
import { useCut } from '../fit'
import Icon from '../Icon/Icon.vue'
import Menu, { type MenuItem } from '../Menu/Menu.vue'
import Tooltip from '../Tooltip/Tooltip.vue'

export interface Account {
  name: string
  /** Under the name: the company, the role. */
  detail?: string | undefined
  /** A picture. */
  src?: string | undefined
  menu: MenuItem[]
}

const props = defineProps<{
  account: Account
  compact?: boolean | undefined
  /** It stands at the end of a bar: the menu ends with it. At the foot of a column it begins with it. */
  atEnd?: boolean | undefined
}>()
const { t } = useI18n()
/** Who, and where: who works for two companies has the same name in both. */
const whole = computed(() => [props.account.name, props.account.detail].filter(Boolean).join(', '))
const name = ref<HTMLElement | null>(null)
const detail = ref<HTMLElement | null>(null)
const [nameCut, detailCut] = [useCut(name), useCut(detail)]
</script>

<template>
  <Menu :items="account.menu" :align="atEnd ? 'end' : 'start'" :label="t('ui.account')">
    <template #trigger="{ toggle, expanded }">
      <button type="button" class="ui-shell-account" :data-compact="compact || undefined" :aria-label="[t('ui.account'), whole].filter(Boolean).join(', ')" v-bind="expanded" @click="toggle">
        <Avatar :name="account.name" :src="account.src" size="sm" aria-hidden="true" />
        <Tooltip v-if="compact || nameCut || detailCut" :text="whole || t('ui.account')" kind="label" />
        <template v-if="!compact">
          <span class="ui-shell-account__who">
            <span ref="name" class="ui-shell-account__name">{{ account.name }}</span>
            <span v-if="account.detail" ref="detail" class="ui-shell-account__detail">{{ account.detail }}</span>
          </span>
          <Icon name="ellipsis" size="sm" />
        </template>
      </button>
    </template>
  </Menu>
</template>

<style scoped>
.ui-shell-account {
  display: flex;
  align-items: center;
  gap: var(--ui-space-3);
  width: 100%;
  min-height: 3rem;
  padding: var(--ui-space-1) var(--ui-nav-list-pad, var(--ui-space-3));
  border: 0;
  border-radius: var(--ui-nav-radius);
  background: none;
  color: var(--ui-nav-list-ink, inherit);
  text-align: start;
  transition: background-color var(--ui-duration-fast) var(--ui-ease);
}
.ui-shell-account[data-compact] { justify-content: center; width: auto; min-width: var(--ui-control-h); min-height: var(--ui-control-h); padding: 0; border-radius: var(--ui-radius-button); }
@media (hover: hover) { .ui-shell-account:hover { background: var(--ui-nav-list-hover, var(--ui-surface-2)); color: var(--ui-nav-list-on-hover, var(--ui-ink)); } }
.ui-shell-account:is(:active, [aria-expanded="true"]) { background: var(--ui-nav-list-hover, var(--ui-surface-2)); color: var(--ui-nav-list-on-hover, var(--ui-ink)); transition: none; }
.ui-shell-account__who { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: var(--ui-leading-tight); }
.ui-shell-account__name { overflow: hidden; font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); text-overflow: ellipsis; white-space: nowrap; }
.ui-shell-account__detail { overflow: hidden; color: var(--ui-nav-list-muted, var(--ui-muted)); font-size: var(--ui-text-xs); text-overflow: ellipsis; white-space: nowrap; }
</style>
