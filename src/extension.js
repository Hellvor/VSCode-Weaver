const vscode = require('vscode');

function activate(extensionContext) {
    function createColorSwatchUri(colorValue) {
	    const safeColor = colorValue
		    .replace(/&/g, '&amp;')
		    .replace(/"/g, '&quot;')
		    .replace(/</g, '&lt;')
		    .replace(/>/g, '&gt;')
		    .replace(/'/g, '&apos;');
	    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><rect x="2" y="2" width="12" height="12" rx="3" fill="${safeColor}" stroke="#888888" stroke-width="1"/></svg>`;

	    return vscode.Uri.parse(`data:image/svg+xml,${encodeURIComponent(svg)}`);
    }


    async function scanWorkspaceStyles() {
	    const files = await vscode.workspace.findFiles('**/*.{css,scss,less}', '**/node_modules/**');
	    const variablesMap = new Map();
	    const colorsMap = new Map();

	    const varRegex = /(--[\w-]+)\s*:\s*([^;}{]+);/g;
	    const colorRegex = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b|\brgba?\([^)]+\)|\bhsla?\([^)]+\)/g;

	    for (const fileUri of files) {
		    const bytes = await vscode.workspace.fs.readFile(fileUri);
		    const text = new TextDecoder('utf-8').decode(bytes);

		    // 1. Extract CSS custom properties (--var-name: value;)
		    let varMatch;
		    while ((varMatch = varRegex.exec(text)) !== null) {
			    const name = varMatch[1].trim();
			    const rawValue = varMatch[2].trim();
			    if (!variablesMap.has(name)) {
				    variablesMap.set(name, {
                        kind: 'variable',
                        label: name,
                        description: rawValue,
                        copyText: `var(${name})`,
                        swatchUri: /^(#|rgb|hsl)/i.test(rawValue) ? createColorSwatchUri(rawValue) : null
                    });

			    }
		    }

		    // 2. Extract standalone colors (#hex, rgb, hsl)
		    let colorMatch;
		    while ((colorMatch = colorRegex.exec(text)) !== null) {
		    	const normalized = colorMatch[0].toLowerCase();
		    	if (!colorsMap.has(normalized)) {
			    	colorsMap.set(normalized, {
					    kind: 'color',
					    label: colorMatch[0],
					    copyText: colorMatch[0],
					    swatchUri: createColorSwatchUri(colorMatch[0])
				    });
			    }
		    }
	    }

	    return [
		    {
			    kind: 'group',
			    label: `CSS Variables (${variablesMap.size})`,
			    children: Array.from(variablesMap.values()).sort((a, b) => a.label.localeCompare(b.label))
		    },
		    {
			    kind: 'group',
			    label: `Colors (${colorsMap.size})`,
			    children: Array.from(colorsMap.values()).sort((a, b) => a.label.localeCompare(b.label))
		    }
	    ];
    }

    function registerPalette(extensionContext) {
	    const paletteEmitter = new vscode.EventEmitter();

	    const copyCommand = vscode.commands.registerCommand(
		    'vscode-weaver.copyPaletteValue',
		    async (textToCopy) => {
		    	if (!textToCopy) {
		    		return;
		    	}
			    await vscode.env.clipboard.writeText(textToCopy);
			    void vscode.window.setStatusBarMessage(`Copied ${textToCopy}`, 2000);
		    }
	    );

	    const refreshCommand = vscode.commands.registerCommand('vscode-weaver.refreshPalette', () => {
		    paletteEmitter.fire();
	    });

	    // Automatically refresh whenever a stylesheet is saved
	    const saveListener = vscode.workspace.onDidSaveTextDocument((doc) => {
	    	if (['css', 'scss', 'less'].includes(doc.languageId)) {
		    	paletteEmitter.fire();
		    }
	    });

	    const paletteView = vscode.window.createTreeView('vscode-weaver.paletteView', {
		    treeDataProvider: {
			    onDidChangeTreeData: paletteEmitter.event,
			    getChildren: async (element) => {
				    if (!element) {
				    	return await scanWorkspaceStyles();
				    }
				    if (element.kind === 'group') {
				    	return element.children;
				    }
				    return [];
			    },
			    getTreeItem: (element) => {
				    const collapsibleState =
					    element.kind === 'group'
						    ? vscode.TreeItemCollapsibleState.Expanded
						    : vscode.TreeItemCollapsibleState.None;

				    const item = new vscode.TreeItem(element.label, collapsibleState);

				    if (element.description) {
				    	item.description = element.description;
				    }

				    if (element.swatchUri) {
				    	item.iconPath = element.swatchUri;
				    } else if (element.kind === 'variable') {
				    	item.iconPath = new vscode.ThemeIcon('symbol-variable');
				    }

				    if (element.copyText) {
				    	item.tooltip = `Click to copy ${element.copyText}`;
				    	item.command = {
				    		command: 'vscode-weaver.copyPaletteValue',
				    		title: 'Copy Value',
				    		arguments: [element.copyText]
				    	};
				    }

				    return item;
			    }
		    }
	    });
        extensionContext.subscriptions.push(paletteEmitter, copyCommand, refreshCommand, saveListener, paletteView);
    }

    registerPalette(extensionContext);

    const treeChangedEmitter = new vscode.EventEmitter();

    const bookmarkDecorationType = vscode.window.createTextEditorDecorationType({
	    gutterIconPath: extensionContext.asAbsolutePath('resources/bookmark.svg'),
	    gutterIconSize: 'contain'
    });

    function updateGutterDecorations(editor) {
	    if (!editor) {
	    	return;
	    }

	    const saved = extensionContext.workspaceState.get('bookmarks', []);
	    const editorUri = editor.document.uri.toString();

	    const decorations = saved
		    .filter((b) => b.uri === editorUri && typeof b.lineNumber === 'number')
		    .map((b) => {
			    const zeroBasedLine = Math.max(0, b.lineNumber - 1);
			    return {
				    range: new vscode.Range(zeroBasedLine, 0, zeroBasedLine, 0),
				    hoverMessage: b.label || `Line ${b.lineNumber}`
			    };
		    });

	    editor.setDecorations(bookmarkDecorationType, decorations);
    }

    const documentChangeListener = vscode.workspace.onDidChangeTextDocument(async (event) => {
	    if (event.contentChanges.length === 0) {
		    return;
	    }

	    const docUri = event.document.uri.toString();
	    const saved = extensionContext.workspaceState.get('bookmarks', []);

	    // Only run if this file actually has bookmarks
	    if (!saved.some((b) => b.uri === docUri)) {
		    return;
	    }

	    let didChange = false;
	    const updated = saved.map((bookmark) => ({ ...bookmark }));

	    for (const change of event.contentChanges) {
		    const startLine1Based = change.range.start.line + 1;
		    const linesRemoved = change.range.end.line - change.range.start.line;
		    const linesAdded = (change.text.match(/\n/g) || []).length;
		    const lineDelta = linesAdded - linesRemoved;

		    if (lineDelta === 0) {
			    continue;
		    }

		    for (const bookmark of updated) {
			    if (
                    bookmark.uri === docUri && 
                    (bookmark.lineNumber > startLine1Based || (bookmark.lineNumber === startLine1Based && change.range.start.character === 0))
                ) {
					bookmark.lineNumber = Math.max(1, bookmark.lineNumber + lineDelta);
					didChange = true;
				}
			}
		}

	    if (didChange) {
		    await extensionContext.workspaceState.update('bookmarks', updated);
		    treeChangedEmitter.fire();
		    updateGutterDecorations(vscode.window.activeTextEditor);
	    }
    });


	const lineNumberActionCommand = vscode.commands.registerCommand(
		'vscode-weaver.lineNumberAction',
		async (lineContext) => {
            if (!lineContext?.uri || lineContext.lineNumber === undefined) {
                return;
            }

            const labelInput = await vscode.window.showInputBox({
                prompt: 'Enter a label for the bookmark (optional)',
                placeHolder: `Line ${lineContext.lineNumber}`
            });

            if (labelInput === undefined) {
                return; // User cancelled the input box
            }

            const trimmedLabel = labelInput.trim();
            const existing = extensionContext.workspaceState.get('bookmarks', []);
            const newBookmark = {
                uri: lineContext.uri.toString(),
                fsPath: lineContext.uri.fsPath,
                lineNumber: lineContext.lineNumber,
                label: trimmedLabel
            }; 

            const filtered = existing.filter(
                (b) => !(b.uri === newBookmark.uri && b.lineNumber === newBookmark.lineNumber)
            );

            await extensionContext.workspaceState.update('bookmarks', [...filtered, newBookmark]);

            updateGutterDecorations(vscode.window.activeTextEditor);
            treeChangedEmitter.fire();
		}
	);

    const bookmarkViewProvider = vscode.window.createTreeView('vscode-weaver.bookmarksView', {
        treeDataProvider: {
            onDidChangeTreeData: treeChangedEmitter.event,
            getChildren: (element) => {
	            // 1. Top level: return grouped file items
	            if (!element) {
		            const saved = extensionContext.workspaceState.get('bookmarks', []);
		            const filesMap = new Map();

		            for (const bookmark of saved) {
			            if (!filesMap.has(bookmark.uri)) {
				            filesMap.set(bookmark.uri, {
					            kind: 'file',
                                uri: bookmark.uri,
					            label: bookmark.fsPath.split(/[\\/]/).pop(),
					            bookmarks: []
				            });
			            }

			            filesMap.get(bookmark.uri).bookmarks.push({
				            kind: 'bookmark',
				            label: bookmark.label ||`Line ${bookmark.lineNumber}`,
				            uri: bookmark.uri,
				            lineNumber: bookmark.lineNumber
			            });
		            }

                    for (const fileEntry of filesMap.values()) {
                        fileEntry.bookmarks.sort((a, b) => a.lineNumber - b.lineNumber);
                    }

		            return Array.from(filesMap.values());
	            }

	            // 2. Expanded file level: return that file's bookmarks
	            if (element.kind === 'file') {
		            return element.bookmarks;
	            }

	            return [];
            },

            getTreeItem: (element) => {
                const collapsibleState = element.kind === 'file' ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None;
                const item = new vscode.TreeItem(element.label, collapsibleState);

                if (element.kind === 'file') {
                    item.resourceUri = vscode.Uri.parse(element.uri);
                    item.iconPath = vscode.ThemeIcon.File;
                }

                if (element.kind === 'bookmark') {
                    item.contextValue = 'bookmarkItem';
                    if (element.label !== `Line ${element.lineNumber}`) {
                        item.description = `Line ${element.lineNumber}`;
                    }

	                item.command = {
		                command: 'vscode-weaver.jumpToBookmark',
		                title: 'Jump to Bookmark',
		                arguments: [element]
	                };
                }

                return item;
            }
        }
    });

    const jumpToBookmarkCommand = vscode.commands.registerCommand(
	    'vscode-weaver.jumpToBookmark',
	    async (element) => {
		    if (!element?.uri || element.lineNumber === undefined) {
		    	return;
		    }

		    const uri = vscode.Uri.parse(element.uri);
		    const document = await vscode.workspace.openTextDocument(uri);
		    const editor = await vscode.window.showTextDocument(document);

		    const zeroBasedLine = Math.max(0, element.lineNumber - 1);
		    const position = new vscode.Position(zeroBasedLine, 0);
		    const range = new vscode.Range(position, position);

		    editor.selection = new vscode.Selection(position, position);
		    editor.revealRange(range, vscode.TextEditorRevealType.InCenter);
	    }
    );

    const deleteBookmarkCommand = vscode.commands.registerCommand(
        'vscode-weaver.deleteBookmark',
        async (element) => {
            if (!element?.uri || element.lineNumber === undefined) {
                return;
            }

            const targetUri = element.uri.toString();
            const existing = extensionContext.workspaceState.get('bookmarks', []);
            const updated = existing.filter(
                (b) => !(b.uri === targetUri && b.lineNumber === element.lineNumber)
            );

            await extensionContext.workspaceState.update('bookmarks', updated);
            treeChangedEmitter.fire();
            updateGutterDecorations(vscode.window.activeTextEditor);
        }
    );

    const searchBookmarksCommand = vscode.commands.registerCommand(
	    'vscode-weaver.searchBookmarks',
	    async () => {
		    await vscode.commands.executeCommand('vscode-weaver.bookmarksView.focus');
		    await vscode.commands.executeCommand('list.find');
	    }
    );

    const activeEditorListener = vscode.window.onDidChangeActiveTextEditor((editor) => {
        updateGutterDecorations(editor);
    });

    updateGutterDecorations(vscode.window.activeTextEditor);

	extensionContext.subscriptions.push(lineNumberActionCommand, bookmarkViewProvider, deleteBookmarkCommand, treeChangedEmitter, activeEditorListener, bookmarkDecorationType, jumpToBookmarkCommand, documentChangeListener, searchBookmarksCommand);
}

function deactivate() {}

module.exports = {
	activate,
	deactivate
};