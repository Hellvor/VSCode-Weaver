# VSCode Weaver

> Makes Web Dev so easy, even a spider could do it.

## Features

### Bookmarks

One of the first features Weaver adds is Bookmarks. Simply bookmark a line, and it'll appear in Weaver's sidebar tab, allowing you to click it, and instantly get taken to the place it is in your code. And the best part? It doesn't touch your files at all, saving all of the bookmarks in the workspace, meaning you can work on other things without filling your bookmarks with stuff from several different projects.

### CSS Palette

Weaver also adds a CSS palette, letting you quickly grab and change colors in your site in a flash,* meaning you no longer need to track down certain sections just to change a few colors.

###### *\*Paintbucket functionality not yet implemented as of 0.0.1*

## Getting Started

Simply hit install. Yep, that's all there is to it.

## Usage

### Adding and Managing Bookmarks

To add a Bookmark, simply open any file, and right-click on the number in the gutter you want to bookmark. (This goober here)

![Le Gutter](resources/screenshots/bookmarks-1.png)

Then, press "Add Bookmark" and an input box will ask for a name.

![Text input box](resources/screenshots/bookmarks-2.png)

You can, however, skip naming the Bookmark by just pressing Enter with the text box still blank, which will just label the Bookmark as the line it's on.

Once you make the Bookmark, this icon will appear beside the line number:

![Bookmark image beside line number](resources/screenshots/bookmarks-3.png)

and the Bookmark will appear in the Weaver tab, under "Bookmarks":

![Bookmark displayed in Weaver Tab](resources/screenshots/bookmarks-4.png)

To delete a Bookmark, simply hover over the entry, and press the "Remove Bookmark" button, or right-click the Bookmark in the gutter, and press "Delete Bookmark"

![Delete button in Weaver Tab](resources/screenshots/bookmarks-5.png)
![Delete button in gutter menu](resources/screenshots/bookmarks-6.png)

###### DISCLAIMER: Breakpoint functionality not added by Weaver.

To rename a Bookmark, simply add a new Bookmark on the same line as the old one, as Weaver will replace duplicate entries with newer entries.

### Using the CSS Palette

The CSS palette will work on it's own! Simply click an entry to copy it!

## Requirements

- Minimum VSCode Version: 1.85.0
- Compatible Enviroments: Desktop and Web
- External Requirements: None

## Known Issues

- During testing, certain updates to Weaver caused VSCode to crash on first start when loading the new code. simply reopen VSCode, as it will run perfectly the second time over

## Feedback and Contributions

- [Explain where users can report bugs or request features.]
- [Add contribution instructions if contributions are welcome.]

## License

- [State the project's license and link to its license file.]