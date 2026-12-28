<script setup lang="ts">
// The first page, a placeholder: take the start page that goes with the look (DESIGN.md) in its place.
import EmptyState from '@/ui/EmptyState/EmptyState.vue'
import Page from '@/ui/Page/Page.vue'
import PageHeader from '@/ui/PageHeader/PageHeader.vue'
</script>

<template>
  <Page data-page="home">
    <PageHeader title="Home" />
    <EmptyState kind="first-use" title="The first page goes here" description="Build it from a recipe, then replace this file." />
  </Page>
</template>
