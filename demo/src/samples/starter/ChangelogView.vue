<script setup lang="ts">
// The release notes of the version that runs, in the reader's language; after a reload the new one is marked off.
import Changelog from '../../../../pages/Changelog/Changelog.vue'
import { useRelease } from './release'

const { version, before, releases } = useRelease()
</script>

<template>
  <Changelog :releases="releases" :version="version" :seen="before" />
</template>
