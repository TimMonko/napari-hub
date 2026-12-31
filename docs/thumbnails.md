# Your plugin's picture

The home page shows a small picture for a plugin when its README has a suitable one.
A script picks it; nobody does it by hand, and there's nothing to sign up for.

## Which image it picks

It takes the **first** image in your README that passes all of these. It tries four at
most, not counting badges and logos.

- **It isn't a badge or a logo.** Images with a word like `badge`, `shields.io`, `logo`
  or `icon` anywhere in their address are skipped, and so are SVGs.
- **It's a PNG, JPEG, GIF or WebP**, of at most 15 MB.
- **It's at least 320 x 180 pixels**, and not a banner or a strip: at most three times
  as wide as it's high, and not much higher than it's wide (5:3).
- **It isn't transparent** anywhere. Logos often are, screenshots aren't.
- **It isn't an empty napari window.** The middle of the picture has to show something.

A GIF becomes a still, from its middle if there's something to see there.

Videos aren't used, so add a screenshot or a GIF too if your README only has a video.

## Change it

Put the picture you want first in your README, then release a new version on PyPI:
the hub reads the README of your newest release. It should show up within a day.

If you replace an image but keep its address, the hub keeps the picture it made
before for up to a month. Give the new file another name to see it sooner.

## No picture?

About two thirds of the plugins have none, and that's fine: the list is made to work
without. If yours should have one, check that its address is a full `https://` link or
points to a file in your repository, and that the image is in the README on PyPI, not
only on GitHub.

The rules are in [`scripts/thumbnails.py`](../scripts/thumbnails.py). If they pick
something silly for your plugin, open an issue.
