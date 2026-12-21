// Open this file with the four example SVGs in the same folder.
// Change version to 1, 2, 3 or 4. Render with F6.
version = 1;
files = ["1-original.svg","2-just-z.svg","3-keep-position.svg","4-reference.svg"];
assert(version >= 1 && version <= 4 && version == floor(version));
linear_extrude(height = 1) import(files[version-1]);
