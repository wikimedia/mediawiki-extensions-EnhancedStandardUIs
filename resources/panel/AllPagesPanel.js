ext = ext || {};
ext.enhancedUI = ext.enhancedUI || {};
ext.enhancedUI.panel = ext.enhancedUI.panel || {};

require( '../widget/IndexPaginator.js' );
require( '../widget/PagePaginator.js' );
require( '../widget/NamespacesMenu.js' );
require( '../data/PagesTree.js' );
require( '../data/store/Store.js' );

ext.enhancedUI.panel.AllPagesPanel = function ( cfg ) {
	ext.enhancedUI.panel.AllPagesPanel.super.apply( this, cfg );
	this.mobileView = cfg.mobileView;
	this.selectedNamespaceId = cfg.namespaceId;
	this.createView = cfg.createView;
	this.alternativeView = null;
	this.alternativeMode = false;
	this.store = new ext.enhancedUI.data.store.Store();
	this.subpageStore = new ext.enhancedUI.data.store.Store();
	this.rawData = [];
	this.$element = $( '<div>' ).addClass( 'enhanced-ui-allpages-panel' );

	this.searchWidget = OO.ui.infuse( '#enhanced-ui-allpages-filter' );
	this.searchWidget.connect( this, {
		change: 'onFilterInput'
	} );
	this.searchWidget.$indicator.attr( 'tabindex', 0 );

	this.setupWidgets();
};

OO.inheritClass( ext.enhancedUI.panel.AllPagesPanel, OO.ui.PanelLayout );

ext.enhancedUI.panel.AllPagesPanel.prototype.setupWidgets = function () {
	this.setupMenu();
	this.$contentCnt = $( '<div>' ).addClass( 'enhanced-ui-allpages-panel-content' );
	this.setupIndex();
	this.setupTree();
	this.setupPaginator();
	this.$resultCounter = $( '<div>' ).attr( 'aria-live', 'polite' ).addClass( 'visually-hidden' );
	this.$contentCnt.append( this.$resultCounter );
	this.$alternativeCnt = $( '<div>' ).hide();
	this.modeSelect = new OO.ui.ButtonSelectWidget();
	this.modeSelect.$element.addClass( 'enhanced-ui-allpages-panel-view-select' );
	this.modeSelect.$element.attr( 'aria-label', mw.msg( 'enhanced-standard-uis-allpages-view' ) );
	this.modeSelect.on( 'select', ( item ) => {
		if ( item ) {
			this.setAlternativeMode( item.getData() );
		}
	} );
	this.$element.append( $( '<div>' ).addClass( 'enhanced-ui-allpages-panel-main' ).append(
		this.modeSelect.$element.hide(), this.$contentCnt, this.$alternativeCnt
	) );
};

ext.enhancedUI.panel.AllPagesPanel.prototype.setupMenu = function () {
	this.$menuCnt = $( '<div>' ).addClass( 'enhanced-ui-allpages-panel-menu' );
	// eslint-disable-next-line no-jquery/no-global-selector
	this.$menuPlaceholder = $( '#skeleton-namespaces' ).clone();
	this.$menuCnt.append( this.$menuPlaceholder );
	this.$menuPlaceholder.attr( 'id', 'enhanced-allpages-skeleton-namespaces' );
	// eslint-disable-next-line no-jquery/no-global-selector
	$( '#skeleton-namespaces' ).empty();
	if ( this.mobileView ) {
		this.$menuCnt.addClass( 'collapsed' );
		this.$menuCnt.addClass( 'oo-ui-icon-next' );
		$( this.$menuCnt ).on( 'click', function () {
			// eslint-disable-next-line no-jquery/no-class-state
			if ( $( this ).hasClass( 'collapsed' ) ) {
				$( this ).removeClass( 'collapsed' );
				$( this ).removeClass( 'oo-ui-icon-next' );
			} else {
				$( this ).addClass( 'collapsed' );
				$( this ).addClass( 'oo-ui-icon-next' );
			}
		} );
	}
	this.namespaceMenu = new ext.enhancedUI.widget.NamespacesMenu( {
		selectedNSId: this.selectedNamespaceId
	} );
	this.namespaceMenu.connect( this, {
		select: 'namespaceSelected',
		redirectChange: 'updateRedirect',
		setup: function () {
			this.selectedNS = this.namespaceMenu.getSelectedNamespaceId();
			this.includeRedirect = this.namespaceMenu.getRedirectStatus();
			this.$menuPlaceholder.empty();
		}
	} );
	this.$menuCnt.append( this.namespaceMenu.$element );
	this.$element.append( this.$menuCnt );
};

ext.enhancedUI.panel.AllPagesPanel.prototype.setupIndex = function () {
	this.$indexPaginator = $( '<div>' ).addClass( 'enhanced-ui-allpages-panel-index-paginator' );
	this.index = new ext.enhancedUI.widget.IndexPaginator( { store: this.store, panel: this } );
	this.$indexPaginator.append( this.index.$element );
	this.$contentCnt.append( this.$indexPaginator );
};

ext.enhancedUI.panel.AllPagesPanel.prototype.setupPaginator = function () {
	this.paginator = new ext.enhancedUI.widget.PagePaginator( {
		store: this.store
	} );
	this.paginator.connect( this, {
		datasetChange: 'onPageChange'
	} );
	this.$contentCnt.append( this.paginator.$element );
};

ext.enhancedUI.panel.AllPagesPanel.prototype.onPageChange = function ( set ) {
	this.rawData = set;
	this.setPages();
};

ext.enhancedUI.panel.AllPagesPanel.prototype.setupTree = function () {
	this.$outerTreeCnt = $( '<div>' ).addClass(
		'enhanced-ui-allpages-panel-tree-cnt' );
	this.$treeCnt = $( '<div>' ).addClass(
		'enhanced-ui-allpages-panel-tree' );

	// eslint-disable-next-line no-jquery/no-global-selector
	this.$treePlaceholder = $( '#skeleton-tree' ).clone();
	this.$outerTreeCnt.append( this.$treePlaceholder );
	this.$treePlaceholder.attr( 'id', 'enhanced-allpages-skeleton-tree' );
	// eslint-disable-next-line no-jquery/no-global-selector
	$( '#skeleton-tree' ).empty();

	this.$outerTreeCnt.append( this.$treeCnt );
	this.$contentCnt.append( this.$outerTreeCnt );
};

ext.enhancedUI.panel.AllPagesPanel.prototype.namespaceSelected = function ( nsId ) {
	if ( this.selectedNS === nsId ) {
		return;
	}
	if ( this.alternativeView && this.alternativeView.isBusy() ) {
		this.namespaceMenu.selectWidget.selectItemByData( this.selectedNS );
		return;
	}
	if ( this.alternativeView ) {
		this.alternativeView.dispose();
	}
	this.alternativeView = this.createView ? this.createView( nsId ) : null;
	this.$treeCnt.children().remove();
	this.showPlaceholder();
	this.selectedNS = nsId;
	this.updateUrlNamespace( nsId );
	this.modeSelect.clearItems();
	if ( this.alternativeView ) {
		this.modeSelect.addItems( [
			new OO.ui.ButtonOptionWidget( { data: true, label: this.alternativeView.label } ),
			new OO.ui.ButtonOptionWidget( {
				data: false, label: mw.msg( 'enhanced-standard-uis-allpages-alphabetical' )
			} )
		] );
		this.modeSelect.$element.show();
		this.modeSelect.selectItemByData( true );
	} else {
		this.modeSelect.$element.hide();
		this.setAlternativeMode( false );
	}
};

/**
 * Switches an optional namespace view without applying title filters to its data.
 *
 * @param {boolean} enabled Whether the optional view is selected
 */
ext.enhancedUI.panel.AllPagesPanel.prototype.setAlternativeMode = function ( enabled ) {
	if ( this.alternativeView && this.alternativeView.isBusy() ) {
		this.modeSelect.selectItemByData( this.alternativeMode );
		return;
	}
	if ( this.alternativeView ) {
		this.alternativeView.dispose();
	}
	this.alternativeMode = enabled;
	this.$alternativeCnt.empty().toggle( enabled );
	this.$contentCnt.toggle( !enabled );
	// The optional view may take over the search box by offering a search( value, now ) method
	this.searchWidget.setDisabled( enabled && !this.alternativeView.search );
	if ( enabled ) {
		this.alternativeView.mount( this.$alternativeCnt );
		if ( this.alternativeView.search ) {
			this.alternativeView.search( this.searchWidget.getValue(), true );
		}
	} else if ( this.selectedNS !== undefined ) {
		if ( this.searchWidget.getValue() ) {
			this.onFilterInput();
		} else {
			this.getPages();
		}
	}
};

ext.enhancedUI.panel.AllPagesPanel.prototype.updateUrlNamespace = function ( nsId ) {
	const url = new URL( window.location.href );
	url.searchParams.set( 'namespace', nsId );
	window.history.replaceState( null, document.title, url.toString() );
};

ext.enhancedUI.panel.AllPagesPanel.prototype.updateRedirect = function ( redirect ) {
	if ( this.includeRedirect === redirect ) {
		return;
	}
	this.includeRedirect = redirect;
	this.getPages();
};

ext.enhancedUI.panel.AllPagesPanel.prototype.getPages = function () {
	if ( this.alternativeMode ) {
		return;
	}
	this.store.loadNS( this.selectedNS ).then( ( data ) => {
		this.setPages( data );
	}, ( error ) => this.onLoadFailure( error ) );
};

ext.enhancedUI.panel.AllPagesPanel.prototype.setPages = function ( data ) {
	if ( data ) {
		this.rawData = Object.values( data );
	}
	this.pages = this.groupData( this.rawData );
	this.updateResults( data );
	this.updatePages();
};

ext.enhancedUI.panel.AllPagesPanel.prototype.showPlaceholder = function () {
	$( this.$treePlaceholder ).removeClass( 'hidden' );
};

ext.enhancedUI.panel.AllPagesPanel.prototype.hidePlaceholder = function () {
	$( this.$treePlaceholder ).addClass( 'hidden' );
};

ext.enhancedUI.panel.AllPagesPanel.prototype.updatePages = function () {
	this.$treeCnt.children().remove();
	this.hidePlaceholder();
	if ( this.pages.length === 0 ) {
		this.$treeCnt.append(
			new OOJSPlus.ui.widget.NoContentPlaceholderWidget( {
				icon: 'allpages-no-page',
				classes: [ 'allpages-empty-pages-cnt' ],
				label: mw.message( 'enhanced-standard-uis-allpages-empty-pages-text' ).text()
			} ).$element
		);
		return;
	}
	for ( const i in this.pages ) {
		const $section = $( '<section>' );
		const $pageTreeLetter = $( '<h2>' ).text( this.alphabetIndex[ i ] );
		$pageTreeLetter.attr( 'aria-label',
			mw.message( 'enhanced-standard-uis-allpages-section-heading-aria-label', this.alphabetIndex[ i ] ).text() );
		const pageTree = new ext.enhancedUI.data.PagesTree( {
			style: {
				IconExpand: 'next',
				IconCollapse: 'expand'
			},
			pages: this.pages[ i ],
			store: this.subpageStore,
			includeRedirect: this.includeRedirect,
			id: 'tree-' + this.alphabetIndex[ i ]
		} );
		$section.append( $pageTreeLetter );
		$section.append( pageTree.$element );
		this.$treeCnt.append( $section );
	}
};

ext.enhancedUI.panel.AllPagesPanel.prototype.onFilterInput = function () {
	if ( this.alternativeMode ) {
		if ( this.alternativeView.search ) {
			this.alternativeView.search( this.searchWidget.getValue() );
		}
		return;
	}
	this.showPlaceholder();
	this.$treeCnt.children().remove();
	this.searchWidget.$input.addClass( 'oo-ui-pendingElement-pending' );
	const searchString = this.searchWidget.getValue();
	this.store.loadPages( this.selectedNS, searchString ).then( ( data ) => {
		this.setPages( data );
		this.searchWidget.$input.removeClass( 'oo-ui-pendingElement-pending' );
	}, ( error ) => this.onLoadFailure( error ) );
};

/**
 * Displays a failed result request explicitly, never retaining stale successful results.
 *
 * @param {Object} error Store request failure
 */
ext.enhancedUI.panel.AllPagesPanel.prototype.onLoadFailure = function ( error ) {
	if ( error.type === 'abort' ) {
		return;
	}
	mw.log.error( error );
	this.hidePlaceholder();
	this.searchWidget.$input.removeClass( 'oo-ui-pendingElement-pending' );
	this.$resultCounter.empty();
	this.$treeCnt.empty().append( $( '<p>' ).attr( 'role', 'alert' )
		.text( mw.msg( 'enhanced-standard-uis-allpages-load-error' ) ) );
};

ext.enhancedUI.panel.AllPagesPanel.prototype.updateResults = function ( data ) {
	const resultNumber = this.calculateResultNumber( data, 0 );
	this.$resultCounter.text(
		mw.message( 'enhanced-standard-uis-allpages-filter-results-label', resultNumber ).text()
	);
};

ext.enhancedUI.panel.AllPagesPanel.prototype.calculateResultNumber = function ( items, resultNumber ) {
	for ( const i in items ) {
		if ( !items[ i ].expanded ) {
			resultNumber += 1;
			continue;
		}
		for ( const j in items[ i ].children ) {
			if ( !items[ i ].children[ j ].expanded ) {
				resultNumber += 1;
				continue;
			}
			return this.calculateResultNumber( [ items[ i ].children[ j ] ], resultNumber );
		}
	}
	return resultNumber;
};

ext.enhancedUI.panel.AllPagesPanel.prototype.groupData = function ( data ) {
	this.alphabetIndex = [];
	if ( Object.keys( data ).length === 0 ) {
		return [];
	}
	let alphabetValue = [];
	const sortedData = [];
	let lastLetter = data[ 0 ].sortkey;

	for ( let i = 0; i < data.length; i++ ) {
		if ( !this.includeRedirect && data[ i ].redirect === true ) {
			continue;
		}
		const startLetter = data[ i ].sortkey;
		if ( lastLetter !== startLetter ) {
			sortedData.push( alphabetValue );
			alphabetValue = [];
		}
		if ( !this.alphabetIndex.includes( startLetter ) ) {
			this.alphabetIndex.push( startLetter );
		}
		alphabetValue.push( data[ i ] );
		lastLetter = startLetter;
	}
	sortedData.push( alphabetValue );
	return sortedData;
};
