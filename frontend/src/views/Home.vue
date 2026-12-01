<template>
  <div class="home">
    <HeroSection />
    <Pricing :isHero="true" />
    <FeaturesSection />
    <CtaSection />
  </div>
</template>

<script setup>
import HeroSection from '@/components/HeroSection.vue'
import Pricing from '@/views/Pricing.vue'
import FeaturesSection from '@/components/FeaturesSection.vue'
import CtaSection from '@/components/CtaSection.vue'
</script>

<style lang="scss" scoped>
.home {
  flex: 1;
}
</style>

