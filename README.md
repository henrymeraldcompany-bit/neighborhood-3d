# neighborhood-3d

## Palm Court

[Explore the neighborhood](https://henrymeraldcompany-bit.github.io/neighborhood-3d/)

An interactive exterior study of a tropical courtyard. The model is reconstructed by eye from six private reference views. Building depths, hidden elevations, the surrounding streetscape and the night lighting are interpretations. The project contains no original photographs, location metadata or surveyed dimensions.

[Panorama](https://henrymeraldcompany-bit.github.io/neighborhood-3d/?view=panorama) · [Night at the gate](https://henrymeraldcompany-bit.github.io/neighborhood-3d/?view=courtyard&time=night) · [Walk](https://henrymeraldcompany-bit.github.io/neighborhood-3d/?view=walk)

### Explore

- Drag the balcony view to orbit. Pinch or scroll to zoom. Pan with two fingers or the right mouse button.
- Open the view name to choose one of eight camera positions. The arrows cycle through them.
- The pin icon places clickable landmarks in the scene.
- Panorama uses three live perspective renders to show the broad original angle. Drag to look around. Tap the panorama control again to orbit.
- Walk switches to eye level in the yard. Use the thumbstick or WASD and drag to look. The walking area is bounded and uses approximate limits. Home restores the balcony view.
- Choose Day or Night to relight the scene. For the widest view on phones, turn the phone sideways.

### Local preview

Serve this directory with `python3 -m http.server 8080` and open http://localhost:8080 in a WebGL 2 browser. GitHub Pages can publish the repository root directly from main.

The static site loads its own files only. The geometry, material maps and cloud shader are generated at runtime in `model.js` and `app.js`. The bundled Three.js r170 module includes OrbitControls. See [the MIT license](THREE-LICENSE.txt).

### Android APK and iOS web access
Live site: https://henry3d.pages.dev/.
There are two entry choices. Download for Android downloads the signed Android trial APK from the same site, not a PWA. Android may require user approval to install an APK downloaded from the browser. The application launches its own Android WebView with the current site and hardware acceleration; an in-app user-agent marker opens the 3D viewer directly. Only the intended HTTPS origin may navigate inside the WebView, without unrestricted native JavaScript bridges. The second button, Continue on Web, opens the viewer directly in the browser for iPhone/iPad and other browsers. Existing standalone PWA launches and the original GitHub Pages benchmark are preserved.
The trial APK is built by the Android workflow and signed with a one-off test certificate. Website content updates are automatic, without APK rebuilds; before distributing future APK updates, establish a persistent private signing key. No signing key is committed to GitHub.
