import {defineConfig,loadEnv,transformWithOxc} from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig(({mode})=>{
 const env=loadEnv(mode,process.cwd(),'REACT_APP_');
 return {
  plugins:[{name:'jsx-in-js',enforce:'pre',async transform(code,id){if(/\/src\/.*\.js$/.test(id))return transformWithOxc(code,id,{lang:'jsx',jsx:{runtime:'automatic'}});}},react()],
  define:{'process.env.REACT_APP_API_URL':JSON.stringify(env.REACT_APP_API_URL||''),
   'process.env.REACT_APP_SOCKET_URL':JSON.stringify(env.REACT_APP_SOCKET_URL||''),
   'process.env.REACT_APP_VERSION':JSON.stringify(env.REACT_APP_VERSION||'1.0.0')},
  // Source files use JSX in .js files. The dependency scanner runs before
  // the normal source transform, so it must parse those files as JSX too.
  optimizeDeps:{rolldownOptions:{moduleTypes:{'.js':'jsx'}}},
  server:{proxy:{'/api':'http://localhost:5001','/socket.io':{target:'http://localhost:5001',ws:true}}},
  build:{outDir:'build'},
  test:{environment:'jsdom',globals:true,setupFiles:['./src/setupTests.js'],include:['src/**/*.test.{js,jsx}']}
 };
});
