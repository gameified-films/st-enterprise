# Shared display transform for still frames from the WebGL capture.
GRADE='scale=iw:ih:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,setsar=1,format=yuv420p'
# Keep the white of the registry spotlights and the engine highlights
# above a deeper blue-black hull. Leave the bridge in its live color space.
ORBIT="curves=all='0/0 0.12/0.087 0.32/0.19 0.55/0.365 0.78/0.639 0.94/0.899 1/1',eq=saturation=0.93"
