<template>
  <div class="not-found-page">
    <div class="container">
      <h1>404</h1>
      <p>{{ $t('not_found.text') }}</p>
      <router-link to="/" class="btn btn-primary">{{ $t('not_found.home') }}</router-link>
    </div>
  </div>
</template>

<style scoped>
.not-found-page {
  min-height: 60vh;
  display: flex;
  align-items: center;
  text-align: center;
  padding: 60px 0;
}
.not-found-page .container { width: 100%; }
h1 {
  font-size: 4rem;
  color: #6c5ce7;
  margin-bottom: 12px;
}
p {
  color: #636e72;
  margin-bottom: 24px;
}
</style>
