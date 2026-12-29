<script setup lang="ts">
import JobProgress from '../../../../../ui/blocks/JobProgress/JobProgress.vue'
</script>

<template>
  <JobProgress title="Invoices for December" :job="{ id: 'job-318', kind: 'invoices', status: 'running', progress: 45, progressMessage: '136 of 303 orders' }" />
</template>
