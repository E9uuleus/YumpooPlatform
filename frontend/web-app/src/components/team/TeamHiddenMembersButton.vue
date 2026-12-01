<script setup lang="ts">
import { Hide } from '@element-plus/icons-vue'
import { ElButton } from 'element-plus'

defineProps<{ count: number }>()
</script>

<template>
  <el-button
    :icon="Hide"
    :class="{ 'filter-active': count > 0 }"
    data-tour="team-hidden-members"
    aria-haspopup="dialog"
    text
  >
    {{ count ? `隐藏成员（${count}）` : '隐藏成员' }}
  </el-button>
</template>
