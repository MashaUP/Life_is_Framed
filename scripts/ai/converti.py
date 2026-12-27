# Converte due modelli TFLite a 8 bit in ONNX: EfficientDet-Lite (dove sono le cose) e MobileNet V3 (che cosa sono).
# I pesi restano salvati a 8 bit, i calcoli si fanno in virgola mobile. Serve solo per rifare i file di «public/ai».
# Uso: python converti.py <modello.tflite> <uscita.onnx>   (servono: numpy, onnx, tflite)
import sys, numpy as np, tflite, onnx
from onnx import helper as H, numpy_helper as N, TensorProto as T
b=open(sys.argv[1],'rb').read(); m=tflite.Model.GetRootAsModel(b,0); g=m.Subgraphs(0)
nome={v:k for k,v in vars(tflite.BuiltinOperator).items() if not k.startswith('_') and isinstance(v,int)}
def cod(o): c=m.OperatorCodes(o.OpcodeIndex()); return nome[max(c.BuiltinCode(),c.DeprecatedBuiltinCode())]
TIPI={tflite.TensorType.INT8:np.int8,tflite.TensorType.INT32:np.int32,tflite.TensorType.FLOAT32:np.float32,tflite.TensorType.UINT8:np.uint8}
def forma(i): t=g.Tensors(i); return [int(x) for x in t.ShapeAsNumpy()] if t.ShapeLength() else []
def dati(i):
    t=g.Tensors(i); d=m.Buffers(t.Buffer()).DataAsNumpy(); return None if isinstance(d,int) else np.frombuffer(d.tobytes(),TIPI[t.Type()]).reshape(forma(i))
def q(i): x=g.Tensors(i).Quantization(); return x.ScaleAsNumpy().astype(np.float32), x.ZeroPointAsNumpy()
def opz(o,C): x=C(); x.Init(o.BuiltinOptions().Bytes,o.BuiltinOptions().Pos); return x
nodi,ini,di=[],[],{}
def nuovo(op,ent,**a): u=f'x{len(nodi)}'; nodi.append(H.make_node(op,ent,[u],**a)); return u
def costante(n,a): ini.append(N.from_array(a,n)); return n
zero,sei=costante('zero',np.float32(0)),costante('sei',np.float32(6))
def attiva(x,f):
    if f==tflite.ActivationFunctionType.NONE: return x
    if f==tflite.ActivationFunctionType.RELU6: return nuovo('Clip',[x,zero,sei])
    if f==tflite.ActivationFunctionType.RELU: return nuovo('Relu',[x])
    raise SystemExit(f'attivazione {f}')
S={tflite.Padding.SAME:'SAME_UPPER',tflite.Padding.VALID:'VALID'}
# L'immagine entra già come il modello la vuole: canali separati, da -1 a 1
ing=g.Inputs(0); L=forma(ing)[1]; di[ing]='foto'; fine={}
for k in range(g.OperatorsLength()):
    o=g.Operators(k); c=cod(o); e=[o.Inputs(i) for i in range(o.InputsLength())]; u=o.Outputs(0)
    if c in('QUANTIZE','DEQUANTIZE'): di[u]=di[e[0]]
    elif c in('CONV_2D','DEPTHWISE_CONV_2D'):
        dw=c[0]=='D'; x=opz(o,tflite.DepthwiseConv2DOptions if dw else tflite.Conv2DOptions); w=dati(e[1]); s,z=q(e[1]); si,_=q(e[0]); assert not z.any()
        w=w.transpose(3,0,1,2) if dw else w.transpose(0,3,1,2); n=w.shape[0]; assert len(s)==n
        W=nuovo('DequantizeLinear',[costante(f'p{k}',w.copy()),costante(f's{k}',s)],axis=0); B=costante(f'b{k}',(dati(e[2])*(s*si[0])).astype(np.float32))
        y=nuovo('Conv',[di[e[0]],W,B],group=n if dw else 1,strides=[x.StrideH(),x.StrideW()],auto_pad=S[x.Padding()],kernel_shape=list(w.shape[2:])); di[u]=attiva(y,x.FusedActivationFunction())
    elif c=='ADD': di[u]=attiva(nuovo('Add',[di[e[0]],di[e[1]]]),opz(o,tflite.AddOptions).FusedActivationFunction())
    elif c=='MAX_POOL_2D': x=opz(o,tflite.Pool2DOptions); di[u]=nuovo('MaxPool',[di[e[0]]],kernel_shape=[x.FilterHeight(),x.FilterWidth()],strides=[x.StrideH(),x.StrideW()],auto_pad=S[x.Padding()])
    elif c=='RESIZE_NEAREST_NEIGHBOR':
        x=opz(o,tflite.ResizeNearestNeighborOptions); f=forma(u); a={'coordinate_transformation_mode':'half_pixel','nearest_mode':'round_prefer_ceil'} if x.HalfPixelCenters() else {'coordinate_transformation_mode':'asymmetric','nearest_mode':'floor'}; assert not x.AlignCorners()
        di[u]=nuovo('Resize',[di[e[0]],'','',costante(f'm{k}',np.array([1,f[3],f[1],f[2]],np.int64))],mode='nearest',**a)
    elif c=='MEAN': di[u]=nuovo('GlobalAveragePool',[di[e[0]]])
    elif c=='SOFTMAX': di[u]=nuovo('Softmax',[di[e[0]]],axis=1); fine['cose']=u
    elif c=='RESHAPE' and len(forma(u))==2: di[u]=nuovo('Flatten',[di[e[0]]],axis=1)
    elif c=='RESHAPE': f=forma(u); di[u]=nuovo('Reshape',[nuovo('Transpose',[di[e[0]]],perm=[0,2,3,1]),costante(f'f{k}',np.array(f,np.int64))])
    elif c=='CONCATENATION': di[u]=nuovo('Concat',[di[i] for i in e],axis=1)
    elif c=='LOGISTIC': di[u]=di[e[0]]; fine['classi']=u   # il massimo non cambia: la sigmoide si fa dopo, su un numero solo per ancora
    elif c=='CUSTOM': fine['riquadri'],fine['ancore']=e[0],e[2]
    else: raise SystemExit(c)
foto=[H.make_tensor_value_info('foto',T.FLOAT,[1,3,L,L])]
if 'cose' in fine:
    f=forma(fine['cose']); nodi.append(H.make_node('Identity',[di[fine['cose']]],['cose'])); G=H.make_graph(nodi,'mobilenet-v3',foto,[H.make_tensor_value_info('cose',T.FLOAT,f)],ini)
else:
    A=dati(fine['ancore']); n=A.shape[0]
    nodi+=[H.make_node('ReduceMax',[di[fine['classi']]],['mm'],axes=[2],keepdims=0),H.make_node('Sigmoid',['mm'],['punti']),H.make_node('ArgMax',[di[fine['classi']]],['cc'],axis=2,keepdims=0),H.make_node('Cast',['cc'],['classe'],to=T.INT32),H.make_node('Identity',[di[fine['riquadri']]],['riquadri'])]
    G=H.make_graph(nodi,'efficientdet-lite',foto,[H.make_tensor_value_info('riquadri',T.FLOAT,[1,n,4]),H.make_tensor_value_info('punti',T.FLOAT,[1,n]),H.make_tensor_value_info('classe',T.INT32,[1,n])],ini)
usati={x for n in nodi for x in n.input}; tolti=[x for x in G.initializer if x.name not in usati]
for x in tolti: G.initializer.remove(x)
M=H.make_model(G,opset_imports=[H.make_opsetid('',13)],producer_name='Life is Framed',ir_version=8); onnx.checker.check_model(M); onnx.save(M,sys.argv[2])
import os; print(sys.argv[2],f'{L}×{L}',round(os.path.getsize(sys.argv[2])/1e6,2),'MB')
