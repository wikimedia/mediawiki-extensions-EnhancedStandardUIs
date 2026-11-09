'use strict';

require( '../../resources/panel/AllPagesPanel.js' );

QUnit.module( 'EnhancedAllPages optional namespace view' );

QUnit.test( 'view buttons share the page-content column above both views', ( assert ) => {
	const panel = {
		$element: $( '<div>' ).appendTo( '#qunit-fixture' ),
		setupMenu: function () {
			this.$element.append( $( '<div>' ).addClass( 'enhanced-ui-allpages-panel-menu' ) );
		},
		setupIndex: () => {},
		setupTree: () => {},
		setupPaginator: () => {}
	};
	ext.enhancedUI.panel.AllPagesPanel.prototype.setupWidgets.call( panel );
	const $main = panel.$element.children( '.enhanced-ui-allpages-panel-main' );
	assert.strictEqual( panel.$element.children().length, 2, 'Only namespace and content columns remain' );
	assert.strictEqual( $main.children()[ 0 ], panel.modeSelect.$element[ 0 ], 'View controls lead the column' );
	assert.strictEqual( $main.children()[ 1 ], panel.$contentCnt[ 0 ], 'Alphabetical results follow' );
	assert.strictEqual( $main.children()[ 2 ], panel.$alternativeCnt[ 0 ], 'Alternative views use the same column' );
} );

QUnit.test( 'row preparation retains original result metadata for optional enrichment', ( assert ) => {
	const result = {
		id: 'Talk:Child', title: 'Child', prefixed: 'Talk:Child', url: '/wiki/Talk:Child',
		leaf: true, exists: true, redirect: false, children: [],
		subjectHierarchy: { items: [ { label: 'Child', url: '/wiki/Child' } ] }
	};
	const data = ext.enhancedUI.data.PagesTree.prototype.prepareData.call( { includeRedirect: true }, [ result ] );
	assert.strictEqual( data[ 0 ].result, result );
	assert.strictEqual( data[ 0 ].href, '/wiki/Talk:Child', 'Result destination is not the subject' );
	let received;
	const listener = ( widget, record ) => {
		received = record;
		assert.strictEqual( widget.labelWidget.$link.attr( 'href' ), '/wiki/Talk:Child' );
	};
	mw.hook( 'enhancedstandarduis.allpages.item' ).add( listener );
	try {
		const tree = new ext.enhancedUI.data.PagesTree( {
			pages: [ result ], store: {}, includeRedirect: true, id: 'result-hook-test'
		} );
		tree.$element.appendTo( '#qunit-fixture' );
		assert.strictEqual( received, result, 'Real rendered items expose the original result' );
	} finally {
		mw.hook( 'enhancedstandarduis.allpages.item' ).remove( listener );
	}
} );

QUnit.test( 'failed result loads surface an alert and clear stale results and busy state', ( assert ) => {
	const $input = $( '<input>' ).addClass( 'oo-ui-pendingElement-pending' );
	const panel = {
		hidePlaceholder: () => {},
		searchWidget: { $input: $input },
		$resultCounter: $( '<div>' ).text( 'Old count' ),
		$treeCnt: $( '<div>' ).text( 'Stale successful result' )
	};
	const log = mw.log.error;
	mw.log.error = () => {};
	try {
		ext.enhancedUI.panel.AllPagesPanel.prototype.onLoadFailure.call( panel, { status: 'error' } );
		assert.strictEqual( panel.$treeCnt.find( '[role="alert"]' ).length, 1 );
		assert.strictEqual( panel.$resultCounter.text(), '' );
		assert.strictEqual( $input.attr( 'class' ), '' );
		assert.false( panel.$treeCnt.text().includes( 'Stale successful result' ) );
	} finally {
		mw.log.error = log;
	}
} );

QUnit.test( 'mode changes dispose the alternative and preserve alphabetical controls', ( assert ) => {
	const prototype = ext.enhancedUI.panel.AllPagesPanel.prototype;
	let mounts = 0;
	let disposals = 0;
	let loads = 0;
	let disabled = null;
	let busy = false;
	let restored;
	const panel = {
		selectedNS: 3000,
		alternativeView: {
			isBusy: () => busy,
			mount: () => mounts++,
			dispose: () => disposals++
		},
		$alternativeCnt: $( '<div>' ).appendTo( '#qunit-fixture' ),
		$contentCnt: $( '<div>' ).appendTo( '#qunit-fixture' ),
		searchWidget: { getValue: () => '', setDisabled: ( value ) => {
			disabled = value;
		} },
		modeSelect: { selectItemByData: ( value ) => {
			restored = value;
		} },
		getPages: () => loads++
	};
	prototype.setAlternativeMode.call( panel, true );
	assert.strictEqual( mounts, 1 );
	assert.true( disabled, 'Title filter cannot alter a placement group' );
	assert.strictEqual( loads, 0, 'No title-store load in hierarchy mode' );
	busy = true;
	prototype.setAlternativeMode.call( panel, false );
	assert.true( restored, 'In-flight writes prevent host replacement' );
	assert.strictEqual( disposals, 1 );
	busy = false;
	prototype.setAlternativeMode.call( panel, false );
	assert.false( disabled );
	assert.strictEqual( disposals, 2, 'Cancels unsubmitted selection and polling' );
	assert.strictEqual( loads, 1 );
	panel.alternativeView = null;
	prototype.setAlternativeMode.call( panel, false );
	assert.strictEqual( loads, 2, 'Standard view needs no adapter' );
} );

QUnit.test( 'an alternative view with search() takes over the title filter', ( assert ) => {
	const prototype = ext.enhancedUI.panel.AllPagesPanel.prototype;
	const searches = [];
	let disabled = null;
	const panel = {
		selectedNS: 3000,
		alternativeMode: false,
		alternativeView: {
			mount: () => {},
			isBusy: () => false,
			dispose: () => {},
			search: ( value, now ) => searches.push( [ value, !!now ] )
		},
		$alternativeCnt: $( '<div>' ).appendTo( '#qunit-fixture' ),
		$contentCnt: $( '<div>' ).appendTo( '#qunit-fixture' ),
		searchWidget: { getValue: () => 'abc', setDisabled: ( value ) => {
			disabled = value;
		} }
	};
	prototype.setAlternativeMode.call( panel, true );
	assert.false( disabled, 'The box stays enabled' );
	assert.deepEqual( searches, [ [ 'abc', true ] ], 'Remembered text applies at once on mount' );
	prototype.onFilterInput.call( panel );
	assert.deepEqual( searches[ 1 ], [ 'abc', false ], 'Typing is forwarded' );
} );

QUnit.test( 'namespace dispatch selects a view only when the optional factory supplies one', ( assert ) => {
	const prototype = ext.enhancedUI.panel.AllPagesPanel.prototype;
	const modes = [];
	let disposed = 0;
	const panel = {
		selectedNS: 0,
		alternativeView: null,
		createView: ( namespace ) => namespace === 3000 ? {
			label: 'Hierarchy', isBusy: () => false, dispose: () => disposed++
		} : null,
		$treeCnt: $( '<div>' ),
		showPlaceholder: () => {},
		updateUrlNamespace: () => {},
		modeSelect: new OO.ui.ButtonSelectWidget(),
		setAlternativeMode: ( enabled ) => modes.push( enabled )
	};
	panel.modeSelect.on( 'select', ( item ) => {
		if ( item ) {
			panel.setAlternativeMode( item.getData() );
		}
	} );
	prototype.namespaceSelected.call( panel, 3000 );
	assert.true( modes[ 0 ], 'Participating namespace defaults to its optional view' );
	assert.strictEqual( panel.modeSelect.getItems().length, 2 );
	prototype.namespaceSelected.call( panel, 0 );
	assert.strictEqual( disposed, 1 );
	assert.false( modes[ 1 ], 'Nonparticipating namespace retains standard behavior' );
	assert.strictEqual( panel.alternativeView, null );
	delete panel.createView;
	prototype.namespaceSelected.call( panel, 1 );
	assert.false( modes[ 2 ], 'Absent provider also retains standard behavior' );
} );
