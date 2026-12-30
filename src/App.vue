<script setup lang="ts">
import Chat from './components/Chat.vue'
import RoiPanel from './components/RoiPanel.vue'
</script>

<template>
  <main>
    <h1>抖店运营助手 · Demo 0</h1>
    <RoiPanel />
    <Chat />
  </main>
</template>

<style>
* { box-sizing: border-box; }
body { margin: 0; background: #f5f7fb; color: #172033; font-family: system-ui, sans-serif; }
</style>

<style scoped>
main { max-width: 900px; margin: 0 auto; padding: 24px 16px; }
h1 { font-size: 24px; margin: 0 0 18px; }
</style>
