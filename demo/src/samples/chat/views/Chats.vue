<script setup lang="ts">
// The list of conversations as a screen of its own: on a phone, where it has no column beside the views.
import { useI18n } from 'vue-i18n'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import ConversationList from '../ConversationList.vue'

const { t } = useI18n()
</script>

<template>
  <Page width="content" data-page="chat.chats">
    <PageHeader :title="t('chat.nav.chats')" />
    <ConversationList />
  </Page>
</template>
