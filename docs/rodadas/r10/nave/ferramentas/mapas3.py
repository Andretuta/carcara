# Luzes noturnas do Sudeste (VIIRS Black Marble 2016): lon -65..-35, lat -35..-5, 8192 px
import numpy as np
from PIL import Image
B='E:/nave/baixados/nasa/noite/'; O='E:/nave/projeto/assets/terra/'
W=Image.new('RGB',(8192,8192))
for k,(x,y) in dict(a=(0,1),b=(1,1),c=(0,0),d=(1,0)).items(): W.paste(Image.open(f'{B}n_{k}.jpg').convert('RGB'),(x*4096,y*4096))
a=np.asarray(W,np.float32)/255; print('media',a.reshape(-1,3).mean(0),'p99',np.percentile(a.max(2),[50,90,99,99.9]))
W.save(O+'noite_br.jpg',quality=93); W.resize((1000,1000),Image.LANCZOS).save('E:/nave/tmp/noite_br.jpg',quality=88)
